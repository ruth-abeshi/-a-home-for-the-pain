A Home for the Pain

There is room for you here, too.

A Home for the Pain is a personal storytelling platform built around grief, loss, healing, memory and the complicated emotions that come with being human.

It provides a space where stories can be shared and readers can find comfort in knowing they are not alone.

Features

- Public homepage displaying published stories.
- Individual pages for reading complete stories.
- Owner authentication and protected administrative routes.
- Create, edit and delete stories.
- Image uploads and image replacement.
- Option to remove existing featured images.
- Responsive design for desktop and mobile screens.

Built With

- HTML
- CSS
- JavaScript
- Node.js
- Express.js
- EJS
- SQLite
- Multer
- bcryptjs
- express-session

Project Structure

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

Running Locally

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file and provide a secure `SESSION_SECRET`.
4. Configure the application database and owner account.
5. Start the application:

```bash
npm start
```

The application runs locally on port 3000 by default.

Purpose

A Home for the Pain was created from the belief that grief deserves room, stories deserve to be heard, and nobody should have to navigate difficult emotions feeling completely alone.

**There is room for you here, too.**
