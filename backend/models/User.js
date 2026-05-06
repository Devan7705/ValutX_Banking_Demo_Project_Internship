const mongoose = require('mongoose');

// This is the "Blueprint" for every user in your bank
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  balance: { type: Number, default: 0 }, // Every new user starts with 0
  
  // This list stores every money movement
  transactions: [
    {
      type: { type: String }, // 'deposit', 'withdraw', 'transfer', 'loan'
      amount: { type: Number },
      date: { type: Date, default: Date.now },
      recipient: { type: String } // Only for transfers
    }
  ],

  // This list stores active loans
  loans: [
    {
      type: { type: String }, // 'home', 'car', 'personal'
      amount: { type: Number },
      tenure: { type: Number },
      date: { type: Date, default: Date.now },
      status: { type: String, default: 'Active' }
    }
  ]
});

module.exports = mongoose.model('User', UserSchema);