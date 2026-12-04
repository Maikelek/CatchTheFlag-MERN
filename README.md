# Catch The Flag

This project is CTF (catch the flag) game made as dynamic webpage using **M**(mysql)**E**(express)**R**(react)**N**(nodejs) stack. The game has a focus on working with web technologies, social networks, encryption, forensics and malware analysis. Its mission is to raise awareness of these technologies and their dangers The project is inspired by HackTheBox, TryHackMe and other CTF games.
#

# Preview

## Index Page
<img src="visuals_for_github/index.png">

#

## Level Template Page
<img src="visuals_for_github/level.png">

#

## AdminMenu Level Moderation Page
<img src="visuals_for_github/admin_level_management.png">

#

## Responsive design
<img src="visuals_for_github/responsive.png">

#

# How to start the application ( DEVELOPMENT VERSION )
* Open 2 terminals


* In first terminal go into **ctf_game** folder
```
cd ctf_game/
```
* Download dependencies for react and express (both at once)
```
npm i
```
* Start react development server with
```
npm run dev -w frontend
```
* In second terminal go into **backend** folder
```
cd ctf_game/backend/
```
* Create there **.env** file 
```
PORT=1245


DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=catch_the_flag_game


SMTP_HOST=smtp.gmail.com
SMTP_USER=your@email.com
SMTP_PASS=yourEmailPa$$w0rd


SESSION_SECRET=long_string_of_at_least_32_random_characters

ADMIN_EMAIL=admin@your.domain
ADMIN_PASSWORD=at_least_12_characters
SEED_DEMO_DATA=true
```
* Create an empty database `catch_the_flag_game` – the tables are created automatically on the first start
* Start the Express server
```
npm run dev
```
* The game runs on http://localhost:3000

# How to run with Docker
* Go into **ctf_game** folder, copy `.env.example` to `.env` and fill `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `SESSION_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`
```
cd ctf_game/
docker compose up -d --build
```
* The game runs on http://localhost:3000

# How to host the application ( PRODUCTION )
* Open 2 terminals


* In first terminal go into **ctf_game** folder
```
cd ctf_game/
```
* Download dependencies for react and express
```
npm i
```
* Build React files into static
```
npm run build
```
* Transfer everything from `frontend/dist` to your web hosting and forward `/api/` on the same domain to the Express server (see `frontend/nginx.conf`)
* In second terminal go into **backend** folder
```
cd ctf_game/backend/
```
* Create there **.env** file 
```
PORT=1245
NODE_ENV=production


DB_HOST=database_server_domain
DB_USER=database_administrator
DB_PASSWORD=database_administrator_password
DB_NAME=catch_the_flag_game


SMTP_HOST=smtp.gmail.com
SMTP_USER=your@email.com
SMTP_PASS=yourEmailPa$$w0rd


SESSION_SECRET=long_string_of_at_least_32_random_characters

ADMIN_EMAIL=admin@your.domain
ADMIN_PASSWORD=at_least_12_characters
APP_URL=https://your.domain
TRUST_PROXY=1
```
* Run the Express server
```
npm start
```
---

 **Happy** **Hacking** 💻
 
 ---
