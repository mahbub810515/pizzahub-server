import 'dotenv/config';
import express from "express";
import cors from "cors";

const port = process.env.PORT 
const app = express();

app.use(express.json());
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

app.get("/", (req, res) => {
  res.send("Welcome to PizzaHut Server!");
});

app.listen(port,()=>{
    console.log(`server started successfully at port: ${port}`);
})