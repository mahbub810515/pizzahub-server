import 'dotenv/config';
import express from "express";
import cors from "cors";
import { ObjectId } from "mongodb";
import { connectDB } from './config/db.js';


const port = process.env.PORT 
const app = express();

app.use(express.json());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);


const db = await connectDB();
const userCollection= db.collection("user");
const menuItemsCollection= db.collection("menuItem");
const orderCollection= db.collection("order");

//http://localhost:5000/ home route for the app
app.get("/", (req, res) => {
  res.send("Welcome to PizzaHut Server!");
});

//http://localhost:5000/users route for gettig all users
app.get("/users", async (req, res) => {
  const cursor = userCollection.find({});
  const result = await cursor.toArray()
  res.send(result)
})

//http://localhost:5000/menuItems route for gettig all menuItems
app.get("/menuItems", async (req, res) => {
  const cursor = menuItemsCollection.find({});
  const result = await cursor.toArray()
  res.send(result)
})

//http://localhost:5000/menuItems route for post menuItems
app.post("/menuItems", async (req, res) => {
  try {
    const menuItem = req.body;

    // Basic validation
    if (!menuItem.name || !menuItem.price || !menuItem.category) {
      return res.status(400).json({
        success: false,
        message: "Name, price and category are required",
      });
    }

    const result = await menuItemsCollection.insertOne({
      ...menuItem,
      price: Number(menuItem.price),
      createdAt: new Date(),
    });

    res.status(201).json({
      success: true,
      message: "Menu item added successfully",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//http://localhost:5000/order route for getting all orders
app.get("/order", async (req, res) => {
  try {
    const cursor = orderCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//http://localhost:5000/order route for creating an order
app.post("/order", async (req, res) => {
  try {
    const orderData = req.body;
    // Basic validation
    console.log("orderData:", orderData)
    const result = await orderCollection.insertOne({...orderData});

    res.status(201).json({
      success: true,
      message: "order added successfully",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//http://localhost:5000/order/:id route for cancelling a pending order
app.patch("/order/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { customerId, status } = req.body ?? {};

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    if (!customerId || status !== "cancelled") {
      return res.status(400).json({
        success: false,
        message: "customerId and cancelled status are required",
      });
    }

    const orderId = new ObjectId(id);
    const order = await orderCollection.findOne({ _id: orderId });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.customerId !== customerId) {
      return res.status(403).json({
        success: false,
        message: "You cannot modify another customer's order",
      });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending orders can be cancelled",
      });
    }

    const result = await orderCollection.updateOne(
      { _id: orderId, customerId, status: "pending" },
      { $set: { status: "cancelled", updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Order could not be cancelled",
      });
    }

    res.json({
      success: true,
      message: "Order cancelled successfully",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

app.listen(port,()=>{
    console.log(`server started successfully at port: ${port}`);
})
export default app