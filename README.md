# A Home for the Pain

**There is room for you here, too.**

A Home for the Pain is a personal storytelling platform built around grief, loss, healing, memory and the complicated emotions that come with being human.

It provides a space where stories can be shared and readers can find comfort in knowing they are not alone.

## Features

- Public homepage displaying published stories.
- Individual pages for reading complete stories.
- Owner authentication and protected administrative routes.
- Create, edit and delete stories.
- Image uploads and image replacement.
- Option to remove existing featured images.
- Persistent login sessions.
- Responsive design for desktop and mobile screens.

## Built With

- HTML
- CSS
- JavaScript
- Node.js
- Express.js
- EJS
- Supabase PostgreSQL
- Supabase Storage
- Multer
- bcryptjs
- express-session
- connect-pg-simple

## Project Structure

```text
a-home-for-the-pain/
│
├── public/
│   └── styles.css
│
├── views/
│   ├── index.ejs
│   ├── post.ejs
│   ├── login.ejs
│   ├── create.ejs
│   └── edit.ejs
│
├── .gitignore
├── package.json
├── package-lock.json
└── server.js
```

## Running Locally

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root.

4. Add the following environment variables:

```env
SESSION_SECRET=your_secure_session_secret
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
DATABASE_URL=your_supabase_session_pooler_connection_string
```

5. Configure your Supabase project, including the required database tables and `story-images` storage bucket.

6. Start the application:

```bash
npm start
```

The application runs locally on port 3000 by default.

**Security:** Never commit your `.env` file or expose your Supabase service role key publicly.

## Purpose

A Home for the Pain was created from the belief that grief deserves room, stories deserve to be heard, and nobody should have to navigate difficult emotions feeling completely alone.

**There is room for you here, too.**
