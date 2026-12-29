-- Happy New Year 2027: run once in Supabase > SQL Editor.
-- The tables are closed to the public. The site can only use the functions below.

create extension if not exists pgcrypto with schema extensions;

create table public.boxes (
  slug       text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$'),
  name       text not null check (char_length(name) between 1 and 18),
  code_hash  bytea not null,
  created_at timestamptz not null default now()
);

create table public.wishes (
  id         uuid primary key default gen_random_uuid(),
  box        text not null references public.boxes (slug) on delete cascade,
  from_name  text not null check (char_length(from_name) between 1 and 18),
  message    text not null check (char_length(message) between 1 and 280),
  cracker    text not null check (cracker in ('rocket', 'anar', 'chakri')),
  from_box   text references public.boxes (slug) on delete set null,
  opened     boolean not null default false,
  created_at timestamptz not null default now()
);
create index wishes_box_idx on public.wishes (box, created_at desc);

alter table public.boxes  enable row level security;
alter table public.wishes enable row level security;
revoke all on public.boxes, public.wishes from anon, authenticated;

-- Midnight in India as 31 December 2026 ends.
create function public.boxes_open() returns boolean
language sql stable set search_path = '' as
$$ select now() >= timestamptz '2027-01-01 00:00:00+05:30' $$;

-- Returns the new box with its access code, or null if the link name is taken.
create function public.create_box(p_slug text, p_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  if p_slug ~ '^(me|open|index|api|w-.*|open-.*)$' then return null; end if;
  for i in 0..7 loop
    code := code || substr(letters, get_byte(bytes, i) % 31 + 1, 1);
  end loop;
  insert into public.boxes (slug, name, code_hash)
  values (p_slug, btrim(p_name), sha256(convert_to(code, 'UTF8')))
  on conflict (slug) do nothing;
  if not found then return null; end if;
  return json_build_object('slug', p_slug, 'name', btrim(p_name), 'code', code);
end $$;

create function public.get_box(p_slug text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('slug', slug, 'name', name) from public.boxes where slug = p_slug
$$;

create function public.drop_wish(p_box text, p_from text, p_message text, p_cracker text, p_from_box text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.wishes where box = p_box) >= 500 then
    raise exception 'This box is full';
  end if;
  insert into public.wishes (box, from_name, message, cracker, from_box)
  values (p_box, btrim(p_from), btrim(p_message), p_cracker,
          (select slug from public.boxes where slug = p_from_box));
end $$;

-- Null if the code is wrong. Before midnight the message is left out.
create function public.open_box(p_slug text, p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'slug', b.slug, 'name', b.name, 'open', public.boxes_open(),
    'wishes', coalesce((
      select json_agg(json_build_object(
        'id', w.id, 'from', w.from_name, 'cracker', w.cracker, 'fromPage', w.from_box, 'opened', w.opened,
        'message', case when public.boxes_open() then w.message end) order by w.created_at desc)
      from public.wishes w where w.box = b.slug), '[]'::json))
  from public.boxes b
  where b.slug = p_slug and b.code_hash = sha256(convert_to(upper(btrim(p_code)), 'UTF8'))
$$;

create function public.mark_opened(p_slug text, p_code text, p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.wishes w set opened = true from public.boxes b
  where w.id = p_id and w.box = b.slug and b.slug = p_slug and public.boxes_open()
    and b.code_hash = sha256(convert_to(upper(btrim(p_code)), 'UTF8'))
$$;

revoke execute on function public.boxes_open(), public.create_box(text, text), public.get_box(text),
  public.drop_wish(text, text, text, text, text), public.open_box(text, text),
  public.mark_opened(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_box(text, text), public.get_box(text),
  public.drop_wish(text, text, text, text, text), public.open_box(text, text),
  public.mark_opened(text, text, uuid) to anon;

notify pgrst, 'reload schema';
