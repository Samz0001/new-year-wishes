-- "Make your sky": sky designs, wish colours, and private UUID links for friends.
-- Run once in Supabase > SQL Editor, after 02-box-design.sql. Existing rows are kept.
begin;

alter table public.boxes drop constraint boxes_design_check;
alter table public.boxes alter column design set default 'midnight-rooftops-lantern';
update public.boxes set design = 'midnight-rooftops-lantern';
alter table public.boxes add constraint boxes_design_check
  check (design ~ '^(midnight|aurora|dusk|galaxy|snow)-(rooftops|mountains|sea|palace)-(lantern|star|kite|balloon)$');
alter table public.boxes add column share_id uuid not null unique default gen_random_uuid();

alter table public.wishes drop constraint wishes_cracker_check;
alter table public.wishes rename column cracker to colour;
update public.wishes set colour = 'gold';
alter table public.wishes add constraint wishes_colour_check check (colour in ('gold', 'red', 'pink', 'teal', 'blue'));

create or replace function public.create_box(p_slug text, p_name text, p_design text default 'midnight-rooftops-lantern') returns json
language plpgsql security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
  share uuid;
begin
  if p_slug ~ '^(me|open|index|api|w-.*|open-.*)$' then return null; end if;
  for i in 0..7 loop
    code := code || substr(letters, get_byte(bytes, i) % 31 + 1, 1);
  end loop;
  insert into public.boxes (slug, name, code_hash, design)
  values (p_slug, btrim(p_name), sha256(convert_to(code, 'UTF8')), p_design)
  on conflict (slug) do nothing
  returning share_id into share;
  if share is null then return null; end if;
  return json_build_object('slug', p_slug, 'name', btrim(p_name), 'code', code, 'share', share);
end $$;

-- What a friend sees: the sky and its lights, but no senders, no messages and not the owner's own link.
create function public.get_shared_box(p_share uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('share', b.share_id, 'name', b.name, 'design', b.design,
    'colours', coalesce((select json_agg(t.colour) from
      (select colour from public.wishes where box = b.slug order by created_at desc limit 40) t), '[]'::json))
  from public.boxes b where b.share_id = p_share
$$;

create function public.send_wish(p_share uuid, p_from text, p_message text, p_colour text, p_from_share uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  target text := (select slug from public.boxes where share_id = p_share);
begin
  if target is null then raise exception 'No such sky'; end if;
  if (select count(*) from public.wishes where box = target) >= 500 then raise exception 'This sky is full'; end if;
  insert into public.wishes (box, from_name, message, colour, from_box)
  values (target, btrim(p_from), btrim(p_message), p_colour,
          (select slug from public.boxes where share_id = p_from_share));
end $$;

create or replace function public.open_box(p_slug text, p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'slug', b.slug, 'name', b.name, 'design', b.design, 'share', b.share_id, 'open', public.boxes_open(),
    'wishes', coalesce((
      select json_agg(json_build_object(
        'id', w.id, 'from', w.from_name, 'colour', w.colour, 'opened', w.opened,
        'fromShare', (select s.share_id from public.boxes s where s.slug = w.from_box),
        'message', case when public.boxes_open() then w.message end) order by w.created_at desc)
      from public.wishes w where w.box = b.slug), '[]'::json))
  from public.boxes b
  where b.slug = p_slug and b.code_hash = sha256(convert_to(upper(btrim(p_code)), 'UTF8'))
$$;

-- Wishes can only be sent through the UUID link from now on.
drop function public.drop_wish(text, text, text, text, text);

revoke execute on function public.get_shared_box(uuid), public.send_wish(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.get_shared_box(uuid), public.send_wish(uuid, text, text, text, uuid) to anon;

commit;
notify pgrst, 'reload schema';
