-- Asesorías: profesionales, disponibilidad semanal y reservas de clientes.
-- Todo el acceso se hace desde el servidor con service role y chequeos explícitos
-- (admin / profesional dueño / cliente dueño), por eso RLS queda activo sin políticas.

create table if not exists public.asesoria_profesionales (
  id text primary key,
  nombre text not null,
  area text not null,
  email text unique,
  telefono text,
  precio_base numeric not null default 0 check (precio_base >= 0),
  comision_pct numeric not null default 0 check (comision_pct between 0 and 100),
  duracion_min integer not null default 60 check (duracion_min between 15 and 240),
  activo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.asesoria_disponibilidad (
  id uuid primary key default gen_random_uuid(),
  profesional_id text not null references public.asesoria_profesionales(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fin time not null,
  created_at timestamptz not null default now(),
  check (hora_fin > hora_inicio)
);
create index if not exists asesoria_disponibilidad_prof_idx on public.asesoria_disponibilidad (profesional_id, dia_semana);

create table if not exists public.asesoria_reservas (
  id uuid primary key default gen_random_uuid(),
  profesional_id text not null references public.asesoria_profesionales(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  cliente_nombre text not null,
  cliente_email text,
  cliente_telefono text,
  area text not null,
  servicio text,
  temas text[] not null default '{}',
  modalidad text not null check (modalidad in ('online', 'presencial')),
  fecha_hora timestamptz not null,
  duracion_min integer not null default 60,
  primera_sesion boolean not null default true,
  precio numeric not null default 0 check (precio >= 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'confirmada', 'cancelada', 'completada')),
  notas_cliente text,
  notas_profesional text,
  motivo_cancelacion text,
  cancelada_por text check (cancelada_por in ('cliente', 'profesional', 'admin')),
  confirmada_at timestamptz,
  cancelada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asesoria_reservas_prof_fecha_idx on public.asesoria_reservas (profesional_id, fecha_hora);
create index if not exists asesoria_reservas_user_idx on public.asesoria_reservas (user_id);
-- Un mismo horario no puede tener dos reservas vigentes para el mismo profesional.
create unique index if not exists asesoria_reservas_turno_unico
  on public.asesoria_reservas (profesional_id, fecha_hora)
  where estado in ('pendiente', 'confirmada');

alter table public.asesoria_profesionales enable row level security;
alter table public.asesoria_disponibilidad enable row level security;
alter table public.asesoria_reservas enable row level security;

insert into public.asesoria_profesionales (id, nombre, area, precio_base, duracion_min, activo)
values ('fin-luciana-blanco', 'Luciana Blanco', 'finanzas', 250000, 60, false)
on conflict (id) do nothing;
