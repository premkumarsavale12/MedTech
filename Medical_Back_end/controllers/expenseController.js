import Expense from '../models/Expense.js';
import ExpenseCategory from '../models/ExpenseCategory.js';
import Sequence from '../models/Sequence.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const createExpense = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { categoryId, categoryName, amount, paymentMode, referenceNumber, notes, date } = req.body;

    const seq = await Sequence.findOneAndUpdate(
      { businessId, sequenceName: 'expense' },
      { $inc: { currentValue: 1 } },
      { new: true, upsert: true }
    );
    const expenseNumber = `EXP-${seq.currentValue}`;

    const expense = await Expense.create({
      businessId,
      expenseNumber,
      categoryId,
      categoryName,
      amount: parseFloat(amount),
      paymentMode,
      referenceNumber,
      notes,
      date: date || new Date(),
      createdBy: req.user._id
    });

    res.status(201).json(new ApiResponse(201, { expense }, 'Expense recorded successfully'));
  } catch (error) { next(error); }
};

export const getExpenses = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { categoryId, from, to, page = 1, limit = 20 } = req.query;

    const query = { businessId };
    if (categoryId) query.categoryId = categoryId;
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }

    const expenses = await Expense.find(query)
      .populate('createdBy', 'name')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ date: -1 });

    const count = await Expense.countDocuments(query);
    const totalAmount = (await Expense.aggregate([
      { $match: query },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]))[0]?.total || 0;

    res.status(200).json(new ApiResponse(200, {
      expenses,
      totalAmount,
      totalPages: Math.ceil(count / limit),
      totalExpenses: count
    }, 'Expenses retrieved'));
  } catch (error) { next(error); }
};

export const getCategories = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    let categories = await ExpenseCategory.find({ businessId });
    if (categories.length === 0) {
      // Seed default categories
      const defaults = ['Rent', 'Salaries', 'Electricity', 'Office Supplies', 'Maintenance', 'Marketing', 'Tea & Refreshments', 'Miscellaneous'];
      categories = await ExpenseCategory.insertMany(defaults.map(name => ({ businessId, name })));
    }
    res.status(200).json(new ApiResponse(200, { categories }, 'Categories retrieved'));
  } catch (error) { next(error); }
};

export const createCategory = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const category = await ExpenseCategory.create({ ...req.body, businessId });
    res.status(201).json(new ApiResponse(201, { category }, 'Category created'));
  } catch (error) { next(error); }
};
