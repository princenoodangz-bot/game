-- ลงทะเบียนเกม "ดันเจี้ยน & เล่นกับเพื่อน" ให้ขึ้นในหน้าเกมและหน้าอันดับ (รันครั้งเดียว)
insert into games (game_name, game_url, category, is_active, reward_xp_multiplier, reward_coin_divisor)
select 'ดันเจี้ยน & เล่นกับเพื่อน', 'party.html', 'math', true, 1, 10
where not exists (select 1 from games where game_url = 'party.html');
select id, game_name, game_url from games where game_url = 'party.html';
