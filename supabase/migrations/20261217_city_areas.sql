-- 城市分区：把以前的小社区名改成城市 / 地区名（neighborhood 字段继续用，只是存地区名）
-- Guelph 里的小社区 → Guelph
update linli_profiles   set neighborhood = 'Guelph' where neighborhood in ('Old University', 'Downtown - Sunny Acres');
update linli_posts      set neighborhood = 'Guelph' where neighborhood in ('Old University', 'Downtown - Sunny Acres');
update linli_businesses set neighborhood = 'Guelph' where neighborhood in ('Old University', 'Downtown - Sunny Acres');
update linli_events     set neighborhood = 'Guelph' where neighborhood in ('Old University', 'Downtown - Sunny Acres');
-- North York、Guelph 已经是地区名，不用改。Devonshire 不确定是哪个城市，先不动。
