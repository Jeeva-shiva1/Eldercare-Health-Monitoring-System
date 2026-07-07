const mongoose = require('mongoose');
const Medicine = require('./models/Medicine');
const User = require('./models/User');
require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI;

async function check() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected.');

  const users = await User.find();
  console.log('Users count:', users.length);
  for (const u of users) {
    const meds = await Medicine.find({ userId: u._id });
    console.log(`User ${u.name} (${u.role}) has ${meds.length} medicines.`);
    meds.forEach(m => console.log(`  - ${m.name} (${m.status})`));
  }

  process.exit(0);
}

check();
