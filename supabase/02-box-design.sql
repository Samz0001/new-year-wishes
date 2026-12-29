-- Box designs. Run once in Supabase > SQL Editor, after setup.sql. Existing boxes and messages are kept.
begin;

alter table public.boxes add column design text not null default 'red-rocket'
  check (design ~ '^(red|teal|pink|blue|purple)-(rocket|anar|chakri|clock|heart)$');

drop function public.create_box(text, text);
create function public.create_box(p_slug text, p_name text, p_design text default 'red-rocket') returns json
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
  insert into public.boxes (slug, name, code_hash, design)
  values (p_slug, btrim(p_name), sha256(convert_to(code, 'UTF8')), p_design)
  on conflict (slug) do nothing;
  if not found then return null; end if;
  return json_build_object('slug', p_slug, 'name', btrim(p_name), 'code', code);
end $$;

create or replace function public.get_box(p_slug text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('slug', slug, 'name', name, 'design', design) from public.boxes where slug = p_slug
$$;

create or replace function public.open_box(p_slug text, p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'slug', b.slug, 'name', b.name, 'design', b.design, 'open', public.boxes_open(),
    'wishes', coalesce((
      select json_agg(json_build_object(
        'id', w.id, 'from', w.from_name, 'cracker', w.cracker, 'fromPage', w.from_box, 'opened', w.opened,
        'message', case when public.boxes_open() then w.message end) order by w.created_at desc)
      from public.wishes w where w.box = b.slug), '[]'::json))
  from public.boxes b
  where b.slug = p_slug and b.code_hash = sha256(convert_to(upper(btrim(p_code)), 'UTF8'))
$$;

-- Only the owner, with the access code, can change the design.
create function public.set_design(p_slug text, p_code text, p_design text) returns boolean
language sql security definer set search_path = '' as $$
  with changed as (
    update public.boxes set design = p_design
    where slug = p_slug and code_hash = sha256(convert_to(upper(btrim(p_code)), 'UTF8')) returning 1)
  select exists (select 1 from changed)
$$;

revoke execute on function public.create_box(text, text, text), public.set_design(text, text, text) from public, anon, authenticated;
grant execute on function public.create_box(text, text, text), public.set_design(text, text, text) to anon;

commit;
notify pgrst, 'reload schema';
