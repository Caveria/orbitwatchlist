import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";


const app = express();
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));
app.use(express.json());

// Create database connection pool
// server.js

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});


// AUTHENTICATION ROUTES
app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log("Login attempt:", { email, password }); // Debug
    
    // Find user by email
    const [users] = await pool.query(
      "SELECT * FROM users WHERE email = ?", 
      [email]
    );
    
    console.log("Found users:", users); // Debug
    console.log("User fields:", users.length > 0 ? Object.keys(users[0]) : []); // Debug
    
    if (users.length === 0) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    
    const user = users[0];
    console.log("User password hash:", user.password_hash); // Debug
    
    // Verify the hashed password using bcrypt
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    console.log("Password valid:", isValidPassword); // Debug
    
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    
    // Return user data (without password hash)
    const { password_hash, ...userWithoutPassword } = user;
    res.json({ 
      id: user.user_id, 
      name: user.username, 
      email: user.email 
    });
    
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error during login" });
  }
});

app.post("/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    // Check if user already exists
    const [existingUsers] = await pool.query(
      "SELECT * FROM users WHERE email = ? OR username = ?", 
      [email, name]
    );
    
    if (existingUsers.length > 0) {
      return res.status(400).json({ message: "Email or username already registered" });
    }
    
    // Hash the password before storing
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    
    // Create new user
    const [result] = await pool.query(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [name, email, hashedPassword]
    );
    
    // Create default watchlist for the user
    await pool.query(
      "INSERT INTO watchlist (user_id, media_id, status) VALUES (?, ?, ?)",
      [result.insertId, 1, 'plan_to_watch']
    );
    
    res.json({ 
      id: result.insertId, 
      name: name, 
      email: email 
    });
    
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ message: "Server error during registration" });
  }
});

// GENRES ROUTES
app.get("/genres", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT genre_id as id, genre_name as name FROM genre");
    res.json(rows);
  } catch (err) {
    console.error("Genres error:", err);
    res.status(500).send("Database error");
  }
});

// MEDIA ROUTES
app.get("/media", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        media_id as id,
        title,
        description,
        release_year as releaseYear,
        duration_minutes as runtimeMin,
        type,
        poster_url as posterUrl,
        imdb_rating as imdbRating,
        created_at as createdAt
      FROM media
    `);
    res.json(rows);
  } catch (err) {
    console.error("Media error:", err);
    res.status(500).send("Database error");
  }
});

app.get("/media/:id/genres", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT g.genre_id as id, g.genre_name as name
      FROM media_genre mg
      JOIN genre g ON mg.genre_id = g.genre_id
      WHERE mg.media_id = ?
    `, [req.params.id]);
    res.json(rows);
  } catch (err) {
    console.error("Media genres error:", err);
    res.status(500).send("Database error");
  }
});

// WATCHLISTS ROUTES
app.get("/users/:userId/watchlists", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        w.watchlist_id as id,
        w.user_id as userId,
        w.media_id as mediaId,
        w.status,
        w.user_rating as userRating,
        w.notes,
        w.added_date as addedAt,
        m.title,
        m.type,
        m.poster_url as posterUrl
      FROM watchlist w
      JOIN media m ON w.media_id = m.media_id
      WHERE w.user_id = ?
    `, [req.params.userId]);
    
    // Transform to match your frontend structure
    const transformed = rows.map(row => ({
      id: row.id,
      userId: row.userId,
      mediaId: row.mediaId,
      status: row.status,
      userRating: row.userRating,
      notes: row.notes,
      addedAt: row.addedAt,
      media: {
        id: row.mediaId,
        title: row.title,
        type: row.type,
        posterUrl: row.posterUrl
      }
    }));
    
    res.json(transformed);
  } catch (err) {
    console.error("Watchlists error:", err);
    res.status(500).send("Database error");
  }
});

app.get("/users/:userId/watchlists/default", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        w.watchlist_id as id,
        w.user_id as userId
      FROM watchlist w
      WHERE w.user_id = ?
      LIMIT 1
    `, [req.params.userId]);
    
    res.json(rows[0] || null);
  } catch (err) {
    console.error("Default watchlist error:", err);
    res.status(500).send("Database error");
  }
});

app.post("/watchlists", async (req, res) => {
  try {
    const { userId, mediaId, status = 'plan_to_watch' } = req.body;
    
    const [result] = await pool.query(
      "INSERT INTO watchlist (user_id, media_id, status) VALUES (?, ?, ?)",
      [userId, mediaId, status]
    );
    
    res.json({ id: result.insertId, userId, mediaId, status });
  } catch (err) {
    console.error("Create watchlist error:", err);
    res.status(500).send("Database error");
  }
});

// WATCHLIST ITEMS ROUTES (using your watchlist table)
app.get("/watchlists/:watchlistId/items", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        w.watchlist_id as id,
        w.user_id as userId,
        w.media_id as mediaId,
        w.status,
        w.user_rating as userRating,
        w.notes,
        w.added_date as addedAt,
        m.title,
        m.type,
        m.poster_url as posterUrl
      FROM watchlist w
      JOIN media m ON w.media_id = m.media_id
      WHERE w.watchlist_id = ?
    `, [req.params.watchlistId]);
    
    res.json(rows);
  } catch (err) {
    console.error("Watchlist items error:", err);
    res.status(500).send("Database error");
  }
});

app.post("/watchlists/:watchlistId/items", async (req, res) => {
  try {
    const { mediaId, status = 'plan_to_watch', userRating, notes } = req.body;
    
    const [result] = await pool.query(
      "INSERT INTO watchlist (user_id, media_id, status, user_rating, notes) VALUES (?, ?, ?, ?, ?)",
      [req.params.watchlistId, mediaId, status, userRating, notes]
    );
    
    res.json({ 
      id: result.insertId, 
      watchlistId: parseInt(req.params.watchlistId),
      mediaId,
      status,
      userRating,
      notes,
      addedAt: new Date().toISOString()
    });
  } catch (err) {
    console.error("Create watchlist item error:", err);
    res.status(500).send("Database error");
  }
});

app.listen(5000, () => {
  console.log("Backend running on port 5000");
});