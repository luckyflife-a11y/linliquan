-- 活动地点的地图位置。只加三个可以空着的栏位，不改动已有活动。
-- loc_approx = true：只显示大概位置（经纬度只留两位小数），用来保护住家地址。
alter table public.linli_events
  add column if not exists lat double precision,
  add column if not exists lon double precision,
  add column if not exists loc_approx boolean not null default false;
alter table public.linli_events add constraint linli_events_pos_ok check (
  (lat is null and lon is null) or (lat is not null and lon is not null and lat between -90 and 90 and lon between -180 and 180
    and (not loc_approx or (lat = round(lat::numeric, 2)::float8 and lon = round(lon::numeric, 2)::float8))));
notify pgrst, 'reload schema';
