const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

app.use(express.json());

app.use(cors({
  origin: "http://localhost:3000",
  credentials: true
}));

mongoose.connect('mongodb://127.0.0.1:27017/vaultx')
  .then(() => console.log("✅ Database Connected Successfully"))
  .catch(err => console.error("❌ Database Connection Failed:", err));

// ✅ USER MODEL (THIS WAS MISSING — ROOT CAUSE OF YOUR BUG)
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  balance: { type: Number, default: 1000 },
  transactions: { type: Array, default: [] },
  loans: { type: Array, default: [] }
});

const User = mongoose.model('User', userSchema);

// SIGNUP
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const newUser = new User({
      name,
      email,
      password,
      balance: 1000,
      transactions: [],
      loans: []
    });

    await newUser.save();

    res.status(201).json({ message: "Account created successfully" });

  } catch (err) {
    console.error("❌ Signup Error:", err);
    res.status(500).json({ message: "Server Error" });
  }
});

// LOGIN
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({ email });

    if (!user || user.password !== password) {
      return res.status(400).json({ message: "Invalid Credentials" });
    }

    res.status(200).json({
      name: user.name,
      balance: Number(user.balance),
      email: user.email
    });

  } catch (err) {
    console.error("❌ Login Error:", err);
    res.status(500).json({ message: "Login Failed" });
  }
});

// USER DATA
app.post('/api/user-data', async (req, res) => {
  try {
    if (!req.body.email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email: req.body.email });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      balance: Number(user.balance),
      transactions: user.transactions || [],
      loans: user.loans || []
    });

  } catch (err) {
    console.error("❌ User Data Error:", err);
    res.status(500).json({ message: "Failed to fetch user data" });
  }
});

// TRANSACTION
app.post('/api/transaction', async (req, res) => {
  try {
    const { email, type, amount, recipientEmail } = req.body;

    if (!email || !type || !amount) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const value = Number(amount);
    if (isNaN(value) || value <= 0) {
      return res.status(400).json({ message: "Invalid Amount" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    if (type === 'deposit') {
      user.balance += value;
      user.transactions.push({ type: 'deposit', amount: value, date: new Date() });
    }

    else if (type === 'withdraw') {
      if (user.balance < value) {
        return res.status(400).json({ message: "Insufficient Balance" });
      }
      user.balance -= value;
      user.transactions.push({ type: 'withdraw', amount: value, date: new Date() });
    }

    else if (type === 'transfer') {
      if (user.balance < value) {
        return res.status(400).json({ message: "Insufficient Balance" });
      }

      const recipient = await User.findOne({ email: recipientEmail });
      if (!recipient) {
        return res.status(404).json({ message: "Recipient not found" });
      }

      user.balance -= value;
      recipient.balance += value;

      user.transactions.push({ type: 'transfer_sent', amount: value, date: new Date() });
      recipient.transactions.push({ type: 'transfer_received', amount: value, date: new Date() });

      await recipient.save();
    }

    await user.save();

    res.json({ message: "Success", balance: user.balance });

  } catch (err) {
    console.error("❌ Transaction Error:", err);
    res.status(500).json({ message: "Transaction Failed" });
  }
});

// LOAN
app.post('/api/loan', async (req, res) => {
  try {
    const { email, type, amount, tenure } = req.body;

    const value = Number(amount);
    const tenureNum = Number(tenure);

    if (!email || !type || !value || !tenureNum) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    user.balance += value;

    user.transactions.push({
      type: `loan_${type}`,
      amount: value,
      date: new Date()
    });

    user.loans.push({
      type,
      amount: value,
      tenure: tenureNum,
      date: new Date(),
      status: 'Active'
    });

    await user.save();

    res.json({ message: "Loan Approved", balance: user.balance });

  } catch (err) {
    console.error("❌ Loan Error:", err);
    res.status(500).json({ message: "Loan Failed" });
  }
});

// TOPUP
app.post('/api/topup', async (req, res) => {
  try {
    const { email, phoneNumber, provider, amount } = req.body;
    const value = Number(amount);

    if (!email || !phoneNumber || !provider || !value) {
      return res.status(400).json({ message: "Missing required details" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.balance < value) {
      return res.status(400).json({ message: "Insufficient Balance" });
    }

    user.balance -= value;

    user.transactions.push({
      type: `recharge_${provider}`,
      amount: value,
      recipient: phoneNumber,
      date: new Date()
    });

    await user.save();

    res.json({ message: "Recharge Successful", balance: user.balance });

  } catch (err) {
    console.error("❌ TopUp Error:", err);
    res.status(500).json({ message: "Server Error during Top-Up" });
  }
});

app.listen(8080, () => console.log("🚀 Server running on Port 8080"));