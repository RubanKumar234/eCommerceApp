# E-commerce starter

React, HTML, and CSS in `client/`. Node.js, Express, and MongoDB in `server/`. Use Node.js 24.

## Run locally

Open two PowerShell terminals at the project root. In the first:

```powershell
cd server
npm install
Copy-Item .env.example .env
npm run dev
```

Set `MONGODB_URI` in `server/.env` to your local MongoDB or Atlas connection string. Restart the API after editing it. The default database is `ecommerce`. Open http://127.0.0.1:3002/api/health/db to check MongoDB.

In the second terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Vite forwards `/api` requests to Express on port 3002. The npm scripts use `ECOMMERCE_PORT` (default 3002) rather than `PORT`; update the Vite proxy if you change it.

## Accounts

Sign up and sign in using an email address and a password of 8–128 characters. Signup signs the user in immediately. Existing email accounts can sign in with their password, including those previously awaiting verification. Guest browsing is available without an account.

Email verification and forgotten-password recovery are not available in this course-project configuration. Signed-in users can change their password. Email ownership is not verified, so this setup is intended for local coursework, not public deployment.

Run `npm test` in `server/` with MongoDB running to check authentication and orders. Tests create and remove temporary records. Rate limits are stored in MongoDB and expire automatically.

## Course demo deployment: Netlify, EC2 and Atlas

The frontend and API must be deployed together and tested over HTTPS. This is a course demo: the catalogue and prices are samples, email addresses are not verified, no password recovery or payment processing is provided, and guest order access is stored in the browser. Do not accept real orders or sensitive customer information with this configuration.

1. Create an Atlas database user with access to the intended database. Add the EC2 instance's current public outbound IP to the Atlas project's IP access list, and confirm the EC2 host can connect before deploying. Add your computer's IP separately if testing locally. Never commit the URI or credentials.
2. Deploy the **whole repository** on EC2: `server/products.js` imports the shared catalogue in `client/src/`. Install Node.js 24 and run `npm ci` in `server/`. Configure `MONGODB_URI`, `MONGODB_DATABASE`, `NODE_ENV=production`, `PUBLIC_APP_URL=https://YOUR-SITE.netlify.app` and `ECOMMERCE_PORT=3002` on EC2. Store secrets outside version control with restricted file permissions; do not put them in Netlify frontend variables. `PUBLIC_APP_URL` must match the browser-facing site origin, including scheme and port.
3. Run `npm start` in `server/` under a service manager that restarts it on reboot. The API listens only on `127.0.0.1:3002`; put an HTTPS reverse proxy such as Nginx or Caddy on the same EC2 instance and route `/api/` to `http://127.0.0.1:3002`. A public domain/subdomain and a valid TLS certificate are needed for the backend HTTPS origin. Open ports 80/443 in the EC2 security group and restrict SSH; do not expose port 3002. Check `https://YOUR-API-DOMAIN/api/health/db` returns `{"ok":true}`.
4. Import the repository into Netlify. The root `netlify.toml` sets the client build and output folder. In Netlify's build environment, set `BACKEND_ORIGIN=https://YOUR-API-DOMAIN` (origin only, no `/api` path). This generates a proxy rewrite for `/api/*`; rebuild after changing it. Never place database credentials in frontend build variables.
5. Open the final HTTPS Netlify site and verify product listing, signup, login across refresh, sign out, guest and account orders, and cancellation. Check `/api/health/db` on the Netlify site as well. Test that unrelated origins are rejected. Netlify proxy and cookie behavior must be verified on the actual deployment; a local build alone cannot establish this.

The application currently identifies authentication rate limits using the immediate connection IP. Behind Netlify and a reverse proxy, several visitors may share a rate-limit bucket; do not trust arbitrary forwarded IP headers without configuring and verifying the complete proxy chain.
