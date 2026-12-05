
create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null default '',
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 280),
  is_verified boolean not null default false,
  is_premium boolean not null default false,
  is_suspended boolean not null default false,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create policy "Signed-in users read profiles" on public.profiles for select to authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- Protect admin-only flags
create or replace function public.protect_profile_flags()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    new.is_verified := old.is_verified;
    new.is_premium := old.is_premium;
    new.is_suspended := old.is_suspended;
  end if;
  new.username := lower(new.username);
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_flags();

-- Signup: profile + roles
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(split_part(coalesce(new.email, 'user'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := base || 'user'; end if;
  base := left(base, 18);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || floor(random() * 9000 + 1000)::int::text;
    exit when n > 20;
  end loop;
  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id, candidate,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', candidate),
    new.raw_user_meta_data->>'avatar_url'
  );
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  if lower(new.email) = 'swen93562@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'swen93562@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- Conversations
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text,
  description text not null default '',
  avatar_url text,
  created_by uuid not null,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member')),
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members(user_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 4000),
  reply_to uuid references public.messages(id) on delete set null,
  edited_at timestamptz,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_conv_created_idx on public.messages(conversation_id, created_at);
create index messages_reply_idx on public.messages(reply_to);

grant select, update on public.conversations to authenticated;
grant select, insert, update, delete on public.conversation_members to authenticated;
grant select, insert, update on public.messages to authenticated;
grant all on public.conversations, public.conversation_members, public.messages to service_role;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create or replace function public.is_member(_conv uuid, _user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members where conversation_id = _conv and user_id = _user)
$$;
create or replace function public.is_group_admin(_conv uuid, _user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = _conv and m.user_id = _user and m.role = 'admin' and c.is_group)
$$;
revoke execute on function public.is_member(uuid, uuid), public.is_group_admin(uuid, uuid) from public, anon;
grant execute on function public.is_member(uuid, uuid), public.is_group_admin(uuid, uuid) to authenticated, service_role;

create policy "Members read conversation" on public.conversations for select to authenticated
  using (public.is_member(id, auth.uid()));
create policy "Group admins update group" on public.conversations for update to authenticated
  using (public.is_group_admin(id, auth.uid())) with check (public.is_group_admin(id, auth.uid()));

create policy "Members read members" on public.conversation_members for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "Group admins add members" on public.conversation_members for insert to authenticated
  with check (public.is_group_admin(conversation_id, auth.uid()));
create policy "Update own read marker or admin" on public.conversation_members for update to authenticated
  using (user_id = auth.uid() or public.is_group_admin(conversation_id, auth.uid()))
  with check (user_id = auth.uid() or public.is_group_admin(conversation_id, auth.uid()));
create policy "Leave or admin removes" on public.conversation_members for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(conversation_id, auth.uid()));

create policy "Members read messages" on public.messages for select to authenticated
  using (public.is_member(conversation_id, auth.uid()));
create policy "Members send messages" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_member(conversation_id, auth.uid())
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_suspended));
create policy "Senders edit own messages" on public.messages for update to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

create or replace function public.bump_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger messages_bump after insert on public.messages for each row execute function public.bump_conversation();

-- RPCs
create or replace function public.start_direct_chat(_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if _other = me then raise exception 'cannot chat with yourself'; end if;
  select c.id into cid from public.conversations c
    where not c.is_group
      and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = me)
      and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = _other)
    limit 1;
  if cid is not null then return cid; end if;
  insert into public.conversations (is_group, created_by) values (false, me) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id) values (cid, me), (cid, _other);
  return cid;
end $$;

create or replace function public.create_group(_name text, _description text, _members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if char_length(trim(_name)) < 1 or char_length(_name) > 64 then raise exception 'invalid name'; end if;
  insert into public.conversations (is_group, name, description, created_by)
    values (true, trim(_name), coalesce(_description, ''), me) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id, role) values (cid, me, 'admin');
  insert into public.conversation_members (conversation_id, user_id)
    select cid, u from unnest(_members) u where u <> me and exists (select 1 from public.profiles where id = u)
    on conflict do nothing;
  return cid;
end $$;
revoke execute on function public.start_direct_chat(uuid), public.create_group(text, text, uuid[]) from public, anon;
grant execute on function public.start_direct_chat(uuid), public.create_group(text, text, uuid[]) to authenticated;

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_members;
