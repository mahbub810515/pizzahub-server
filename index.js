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

const FREE_PLAN_LIMIT = 3;

const toObjectId = (value) =>
  typeof value === "string" && ObjectId.isValid(value) ? new ObjectId(value) : null;

const findUserById = async (userId) => {
  if (!userId) return null;
  const objectId = toObjectId(userId);
  if (objectId) {
    const user = await userCollection.findOne({ _id: objectId });
    if (user) return user;
  }
  return userCollection.findOne({ id: userId });
};

const isPremiumVendor = (vendor) => {
  if (!vendor || vendor.subscriptionPlan !== "premium") return false;
  if (vendor.subscriptionExpiresAt) {
    return new Date(vendor.subscriptionExpiresAt).getTime() > Date.now();
  }
  return true;
};

const activeItemFilter = (vendorId) => ({
  vendorId,
  status: { $in: ["approved", "pending"] },
  isActive: { $ne: false },
});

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

//http://localhost:5000/menuItems route for creating a menu item
app.post("/menuItems", async (req, res) => {
  try {
    const menuItem = req.body ?? {};
    const itemName = String(menuItem.itemName ?? menuItem.name ?? "").trim();
    const category = String(menuItem.category ?? "").trim();
    const description = String(menuItem.description ?? "").trim();
    const location = String(menuItem.location ?? "").trim();
    const vendorId = String(menuItem.vendorId ?? "").trim();
    const price = Number(menuItem.price);
    const images = Array.isArray(menuItem.images)
      ? menuItem.images
          .filter((image) => typeof image === "string" && image.trim())
          .map((image) => image.trim())
      : typeof menuItem.image === "string" && menuItem.image.trim()
        ? [menuItem.image.trim()]
        : [];

    if (!itemName || !category || !description || !location || !vendorId) {
      return res.status(400).json({
        success: false,
        message: "Item name, category, description, location and vendorId are required",
      });
    }

    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid price greater than 0 is required",
      });
    }

    if (images.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one item image is required",
      });
    }

    const vendor = await findUserById(vendorId);

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor account not found",
      });
    }

    if (vendor.role && vendor.role !== "vendor") {
      return res.status(403).json({
        success: false,
        message: "Only vendors can add menu items",
      });
    }

    if (!isPremiumVendor(vendor)) {
      const activeCount = await menuItemsCollection.countDocuments(
        activeItemFilter(vendorId)
      );

      if (activeCount >= FREE_PLAN_LIMIT) {
        return res.status(403).json({
          success: false,
          message: `Free plan allows up to ${FREE_PLAN_LIMIT} active menu items. Upgrade to Premium to publish more.`,
        });
      }
    }

    const result = await menuItemsCollection.insertOne({
      vendorId,
      itemName,
      category,
      description,
      price,
      location,
      images,
      status: "pending",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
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

//http://localhost:5000/menuItems/:id route for updating a vendor's own menu item
app.patch("/menuItems/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { vendorId, ...updates } = req.body ?? {};

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item id",
      });
    }

    if (!vendorId) {
      return res.status(400).json({
        success: false,
        message: "vendorId is required",
      });
    }

    const itemId = new ObjectId(id);
    const item = await menuItemsCollection.findOne({ _id: itemId });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    if (item.vendorId !== vendorId) {
      return res.status(403).json({
        success: false,
        message: "You cannot modify another vendor's menu item",
      });
    }

    const updateFields = {};

    if (updates.itemName !== undefined) {
      const itemName = String(updates.itemName).trim();
      if (!itemName) {
        return res.status(400).json({
          success: false,
          message: "Item name is required",
        });
      }
      updateFields.itemName = itemName;
    }

    if (updates.category !== undefined) {
      const category = String(updates.category).trim();
      if (!category) {
        return res.status(400).json({
          success: false,
          message: "Category is required",
        });
      }
      updateFields.category = category;
    }

    if (updates.description !== undefined) {
      const description = String(updates.description).trim();
      if (!description) {
        return res.status(400).json({
          success: false,
          message: "Description is required",
        });
      }
      updateFields.description = description;
    }

    if (updates.location !== undefined) {
      const location = String(updates.location).trim();
      if (!location) {
        return res.status(400).json({
          success: false,
          message: "Location is required",
        });
      }
      updateFields.location = location;
    }

    if (updates.price !== undefined) {
      const price = Number(updates.price);
      if (!Number.isFinite(price) || price <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid price greater than 0 is required",
        });
      }
      updateFields.price = price;
    }

    if (updates.images !== undefined) {
      const images = Array.isArray(updates.images)
        ? updates.images
            .filter((image) => typeof image === "string" && image.trim())
            .map((image) => image.trim())
        : [];

      if (images.length === 0) {
        return res.status(400).json({
          success: false,
          message: "At least one item image is required",
        });
      }
      updateFields.images = images;
    }

    if (updates.isActive !== undefined) {
      const nextActive = Boolean(updates.isActive);

      if (nextActive) {
        const vendor = await findUserById(vendorId);

        if (!isPremiumVendor(vendor)) {
          const activeCount = await menuItemsCollection.countDocuments({
            ...activeItemFilter(vendorId),
            _id: { $ne: itemId },
          });

          if (activeCount >= FREE_PLAN_LIMIT) {
            return res.status(403).json({
              success: false,
              message: `Free plan allows up to ${FREE_PLAN_LIMIT} active menu items. Upgrade to Premium to activate more.`,
            });
          }
        }
      }

      updateFields.isActive = nextActive;
    }

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
    }

    updateFields.updatedAt = new Date();

    await menuItemsCollection.updateOne(
      { _id: itemId, vendorId },
      { $set: updateFields }
    );

    const updated = await menuItemsCollection.findOne({ _id: itemId });

    res.json({
      success: true,
      message: "Menu item updated successfully",
      data: updated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

//http://localhost:5000/menuItems/:id route for deleting a vendor's own menu item
app.delete("/menuItems/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const vendorId = String(
      req.query.vendorId ?? req.body?.vendorId ?? ""
    ).trim();

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item id",
      });
    }

    if (!vendorId) {
      return res.status(400).json({
        success: false,
        message: "vendorId is required",
      });
    }

    const itemId = new ObjectId(id);
    const item = await menuItemsCollection.findOne({ _id: itemId });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    if (item.vendorId !== vendorId) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete another vendor's menu item",
      });
    }

    await menuItemsCollection.deleteOne({ _id: itemId, vendorId });

    res.json({
      success: true,
      message: "Menu item deleted successfully",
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

//http://localhost:5000/order/:id route for customer cancel / vendor accept or reject
app.patch("/order/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { customerId, vendorId, status } = req.body ?? {};

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    if (!["cancelled", "accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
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

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending orders can be updated",
      });
    }

    if (status === "cancelled") {
      if (!customerId) {
        return res.status(400).json({
          success: false,
          message: "customerId is required",
        });
      }

      if (order.customerId !== customerId) {
        return res.status(403).json({
          success: false,
          message: "You cannot modify another customer's order",
        });
      }
    } else {
      if (!vendorId) {
        return res.status(400).json({
          success: false,
          message: "vendorId is required",
        });
      }

      if (order.vendorId !== vendorId) {
        return res.status(403).json({
          success: false,
          message: "You cannot modify another vendor's order",
        });
      }
    }

    const result = await orderCollection.updateOne(
      { _id: orderId, status: "pending" },
      { $set: { status, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Order could not be updated because it is no longer pending",
      });
    }

    res.json({
      success: true,
      message: `Order ${status} successfully`,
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