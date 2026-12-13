
import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";

const port = process.env.PORT || 5000;
const app = express();

app.use(express.json());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Connect MongoDB
const db = await connectDB();

// Get collections
const userCollection = db.collection("user");
const menuItems = db.collection("menuItems");

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to PizzaHut Server!");
});


import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";

const port = process.env.PORT || 5000;
const app = express();

app.use(express.json());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Connect MongoDB
const db = await connectDB();

// Get collections
const userCollection = db.collection("user");
const menuItems = db.collection("menuItems");

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to PizzaHut Server!");
});

// Get all users
app.get("/users", async (req, res) => {
  try {
    const result = await userCollection.find({}).toArray();

    res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

app.listen(port, () => {
  console.log(`Server started successfully at port: ${port}`);
});


app.listen(port, () => {
  console.log(`Server started successfully at port: ${port}`);
});
