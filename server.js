console.log("Node is reading my file");

const express = require("express");

const multer = require("multer");

const path = require("path");

const fs = require("fs");

const bcrypt = require("bcryptjs");

const session = require("express-session");

require("dotenv").config();

const app = express();

app.use(session({
    name: "home_for_the_pain.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 1000 * 60 * 60 * 2
    }
}));


// Intro SQL

const {DatabaseSync} = require("node:sqlite");

const db = new DatabaseSync(path.join(__dirname, "blog.db"));

db.exec(`CREATE TABLE IF NOT EXISTS posts(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    image TEXT
    )
`);

db.exec(`CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('owner', 'author')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);

const getAllPosts = db.prepare("SELECT * FROM posts ORDER BY id DESC");

const getPostById = db.prepare("SELECT * FROM posts WHERE id = ?");

const insertPost = db.prepare(`INSERT INTO posts (title, content, image)
    VALUES (?,?,?)
`);

const updatePost = db.prepare(`
    UPDATE posts
    SET title = ?, content = ?, image = ?
    WHERE id = ?
`);

const deletePost = db.prepare(`
    DELETE FROM posts
    WHERE id = ?
`);

const getUserByUsername = db.prepare("SELECT * FROM users WHERE username = ? ");



// Multer

const storage = multer.diskStorage({
    destination: (req, file, cb) =>{ 
        cb(null, path.join(__dirname, "uploads"));

    },

    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }

});

const fileFilter = (req, file, cb) => {

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    }

    else{
        cb(new Error("Only JPEG, PNG and WebP images are allowed."));
    }
};

const upload = multer({
    storage:storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }

});

function deleteImage(imagePath) {
    if (!imagePath) return;

    const filename = path.basename(imagePath);
    const fullPath = path.join(__dirname, "uploads", filename);

    try {
        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
        }
    } catch (error) {
        console.error("Could not delete image:", error);
    }
}

app.set("view engine", "ejs");

app.use(express.urlencoded({extended: true}));

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use(express.static(path.join(__dirname, "public")));

function requireAuth (req, res, next){
    if(!req.session.user){
        return res.redirect("/login");
    }

    next();
}

function requireOwner(req, res, next){
    if(!req.session.user){
        return res.redirect("/login");
    }

    if(req.session.user.role !== "owner"){
        return res.status(403).send("Access denied");
    }

    next();
}


// Homepage Route

app.get("/login", (req, res) => {
    res.render("login", {
        error: null
    });
});

app.post("/login", async(req, res) => {
    const {username, password} = req.body;

    const user = getUserByUsername.get(username);

    if(!user){
    return res.status(401).render("login", {
        error: "Invalid username or password."
    });
}

    const passwordMatches = await bcrypt.compare(
        password,
        user.password_hash
    );

    if(!passwordMatches){
    return res.status(401).render("login", {
        error: "Invalid username or password."
    });
}

    req.session.regenerate((err) => {
        if (err){
            return res.status(500).send("Could not create login session.");
        }
    
    req.session.user ={
        id: user.id,
        username: user.username,
        role: user.role
    };

    req.session.save((err) => {
        if (err) {
            return res.status(500).send("Could not save login session");
        }

        res.redirect("/");
    });

});
});

app.post("/logout", (req, res) => {
    req.session.destroy((err) => {
        if(err){
            return res.status(500).send("Could not log out.");
        }

        res.clearCookie("home_for_the_pain.sid");
        res.redirect("/");
    });
});

app.get("/", (req, res) => {

    const posts = getAllPosts.all();

    console.log("HOMEPAGE DATABASE DATA:", posts);

    res.render("index", {
        title: "A Home for the Pain",
        tagline: "There is room for you here, too.",
        posts: posts,
        user: req.session.user
    });
});

// Create Form Route

app.get("/posts/new", requireOwner, (req, res) => {
    res.render("create");
});

// Second Route: Individual Posts

app.get("/posts/:id", (req, res) => {

    const postId = Number(req.params.id);

    const post = getPostById.get(postId);
    
    if(!post) {
        return res.status(404).send("Post not found");
    }

    res.render("post", {
    post: post,
    user: req.session.user
});

});

// Post Route

app.post("/posts", requireOwner, upload.single("image"), (req, res) => {
    const result = insertPost.run(
    req.body.title,
    req.body.content,
    req.file ? `/uploads/${req.file.filename}` : null
);

res.redirect(`/posts/${result.lastInsertRowid}`);
});

// Edit Route

app.get("/posts/:id/edit", requireOwner, (req, res) => {

    const postId = Number(req.params.id);
    const post = getPostById.get(postId);

    if(!post) {
        return res.status(404).send("Post Not Found");
    }

    res.render("edit", {post:post});
});

app.post("/posts/:id/edit", requireOwner, upload.single("image"), (req, res) => {
    const postId = Number(req.params.id);
    const post = getPostById.get(postId);

    if (!post) return res.status(404).send("Post not found");

    let image = post.image
    
    if (req.file) {
        image = `/uploads/${req.file.filename}`;
    } 
    
    else if (req.body.removeImage === "true") {
    image = null;
    }

if (post.image && post.image !== image) {
    deleteImage(post.image);
}

    const content = req.body.content
    .split(/\r?\n/)
    .map(line => line.replace(/^ /, ""))
    .join("\n");

updatePost.run(req.body.title, content, image, postId);

    res.redirect(`/posts/${postId}`);
});

// Delete Route

app.post("/posts/:id/delete", requireOwner, (req, res) => {

    const postId = Number(req.params.id);

    const post = getPostById.get(postId);
    
    if (!post) {
        return res.status(404).send("Post not found");
    }

deletePost.run(postId);

deleteImage(post.image);

    res.redirect("/");
});

// Upload Error Handling

app.use((err, req, res, next) => {

    if(err instanceof multer.MulterError){
        if(err.code === "LIMIT_FILE_SIZE"){
            return res.status(400).send("Image must be 5MB or smaller.");
        }

        return res.status(400).send("There was a problem upoading your image.");
    }

    if (err) {
        return res.status(400).send(err.message);
    }

    next();
});

// Start the Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

