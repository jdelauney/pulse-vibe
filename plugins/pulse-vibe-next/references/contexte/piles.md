# Pulse Next.js pack – before choosing the stack

This pack covers any web project, hosted in Europe: from the simple showcase page with its contact form to the application with accounts and shared data. It opens the **direct route** for each of them: recommend its stack alone; present other options, lighter for a showcase site, on the user's request.

Its production database is Neon; for development, `/pulse:tech` then offers « Neon pour tout » or « PostgreSQL dans Docker en local, Neon en ligne ». An imposed MariaDB or MySQL database remains possible (« MariaDB partout », Docker Desktop on the computer): the pack then keeps all its rules. Its hosting is Vercel; `/pulse:tech` also offers a rented server, with or without Docker (the database can then stay on that server).

At verification (step 4), check in particular:

- Neon's free plan (storage, transfer, sleep);
- Vercel's free plan (Hobby), reserved for **non-commercial** use and limited for image optimization; a site that sells or promotes a business needs the Pro plan: tell the user before they choose;
- for a rented server: its price and its data center's country;
- the Frankfurt region for personal data;
- the latest published versions (`npm view next version`).
