console.log("Node is reading my file");

const express = require("express");

const multer = require("multer");

const path = require("path");

const bcrypt = require("bcryptjs");

const session = require("express-session");

const pg = require("pg");

const PgSession = require("connect-pg-simple")(session);

require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

supabase
    .from("posts")
    .select("id")
    .limit(1)
    .then(({ data, error }) => {
        if (error) {
            console.error("Supabase connection failed:", error.message);
        } else {
            console.log("Supabase database connection successful!");
        }
    });

const app = express();

app.set("trust proxy", 1);

const sessionStore = new PgSession({
    pool: pool,
    tableName: "user_sessions",
    createTableIfMissing: true
});

app.use(session({
    store: sessionStore,
    name: "home_for_the_pain.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 1000 * 60 * 60 * 2
    }
}));


// Multer

const storage = multer.memoryStorage();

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

app.set("view engine", "ejs");

app.use(express.urlencoded({extended: true}));

app.use(express.static(path.join(__dirname, "public")));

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

app.post("/login", async (req, res) => {
    const { username, password } = req.body;

    try {
        const { data: user, error } = await supabase
            .from("users")
            .select("*")
            .eq("username", username)
            .maybeSingle();

        if (error) {
            console.error("Login database error:", error.message);
            return res.status(500).send("Something went wrong. Please try again.");
        }

        if (!user) {
            return res.status(401).render("login", {
                error: "Invalid username or password."
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).render("login", {
                error: "Invalid username or password."
            });
        }

        req.session.regenerate((err) => {
            if (err) {
                return res.status(500).send("Could not create login session.");
            }

            req.session.user = {
                id: user.id,
                username: user.username,
                role: user.role
            };

            req.session.save((err) => {
                if (err) {
                    return res.status(500).send("Could not save login session.");
                }

                res.redirect("/");
            });
        });

    } catch (error) {
        console.error("Login error:", error.message);
        res.status(500).send("Something went wrong. Please try again.");
    }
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

app.get("/", async (req, res) => {
    try {
        const { data: posts, error } = await supabase
            .from("posts")
            .select("*")
            .order("id", { ascending: false });

        if (error) {
            throw error;
        }

        res.render("index", {
            title: "A Home for the Pain",
            tagline: "There is room for you here, too.",
            posts: posts,
            user: req.session.user
        });

    } catch (error) {
        console.error("Homepage error:", error.message);
        res.status(500).send("Could not load stories.");
    }
});

// Create Form Route

app.get("/posts/new", requireOwner, (req, res) => {
    res.render("create");
});

// Second Route: Individual Posts

app.get("/posts/:id", async (req, res) => {
    const postId = Number(req.params.id);

    try {
        const { data: post, error } = await supabase
            .from("posts")
            .select("*")
            .eq("id", postId)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!post) {
            return res.status(404).send("Post not found");
        }

        res.render("post", {
            post: post,
            user: req.session.user
        });

    } catch (error) {
        console.error("Story error:", error.message);
        res.status(500).send("Could not load this story.");
    }
});

// Post Route

app.post("/posts", requireOwner, upload.single("image"), async (req, res) => {
    let uploadedFilename = null;

    try {
        let image = null;

        if (req.file) {
            uploadedFilename = Date.now() + path.extname(req.file.originalname);

            const { error: uploadError } = await supabase.storage
                .from("story-images")
                .upload(uploadedFilename, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) {
                throw uploadError;
            }

            const { data: publicUrlData } = supabase.storage
                .from("story-images")
                .getPublicUrl(uploadedFilename);

            image = publicUrlData.publicUrl;
        }

        const { data: post, error } = await supabase
            .from("posts")
            .insert({
                title: req.body.title,
                content: req.body.content,
                image: image
            })
            .select("id")
            .single();

        if (error) {
            throw error;
        }

        res.redirect(`/posts/${post.id}`);

    } catch (error) {
        console.error("Create story error:", error.message);

        if (uploadedFilename) {
            await supabase.storage
                .from("story-images")
                .remove([uploadedFilename]);
        }

        res.status(500).send("Could not create your story. Please try again.");
    }
});


// Edit Route
app.get("/posts/:id/edit", requireOwner, async (req, res) => {

    const postId = Number(req.params.id);

    try {
        const { data: post, error } = await supabase
            .from("posts")
            .select("*")
            .eq("id", postId)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!post) {
            return res.status(404).send("Post not found");
        }

        res.render("edit", { post: post });

    } catch (error) {
        console.error("Edit page error:", error.message);
        res.status(500).send("Could not load the edit page.");
    }
});

// Save Edited Story
app.post("/posts/:id/edit", requireOwner, upload.single("image"), async (req, res) => {
    const postId = Number(req.params.id);
    let uploadedFilename = null;

    try {
        const { data: post, error: fetchError } = await supabase
            .from("posts")
            .select("*")
            .eq("id", postId)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!post) {
            return res.status(404).send("Post not found");
        }

        let image = post.image;

        if (req.file) {
            uploadedFilename = `${Date.now()}${path.extname(req.file.originalname)}`;

            const { error: uploadError } = await supabase.storage
                .from("story-images")
                .upload(uploadedFilename, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) throw uploadError;

            const { data: publicUrlData } = supabase.storage
                .from("story-images")
                .getPublicUrl(uploadedFilename);

            image = publicUrlData.publicUrl;

        } else if (req.body.removeImage === "true") {
            image = null;
        }

        const { error: updateError } = await supabase
            .from("posts")
            .update({
                title: req.body.title,
                content: req.body.content,
                image: image
            })
            .eq("id", postId);

        if (updateError) throw updateError;

        // Delete the old image only after the update succeeds.
        if (post.image && post.image !== image) {
            const oldFilename = decodeURIComponent(
                new URL(post.image).pathname.split("/").pop()
            );

            const { error: deleteError } = await supabase.storage
                .from("story-images")
                .remove([oldFilename]);

            if (deleteError) {
                console.error("Could not delete old image:", deleteError.message);
            }
        }

        res.redirect(`/posts/${postId}`);

    } catch (error) {
        console.error("Edit story error:", error.message);

        if (uploadedFilename) {
            await supabase.storage
                .from("story-images")
                .remove([uploadedFilename]);
        }

        res.status(500).send("Could not update your story. Please try again.");
    }
});

// Delete Route

app.post("/posts/:id/delete", requireOwner, async (req, res) => {
    const postId = Number(req.params.id);

    try {
        const { data: post, error: fetchError } = await supabase
            .from("posts")
            .select("*")
            .eq("id", postId)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!post) {
            return res.status(404).send("Post not found");
        }

        const { error: deleteError } = await supabase
            .from("posts")
            .delete()
            .eq("id", postId);

        if (deleteError) throw deleteError;

        if (post.image) {
            const filename = decodeURIComponent(
                new URL(post.image).pathname.split("/").pop()
            );

            const { error: imageDeleteError } = await supabase.storage
                .from("story-images")
                .remove([filename]);

            if (imageDeleteError) {
                console.error("Could not delete story image:", imageDeleteError.message);
            }
        }

        res.redirect("/");

    } catch (error) {
        console.error("Delete story error:", error.message);
        res.status(500).send("Could not delete this story.");
    }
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

