import Expense from '../models/Expense.js';
import ExpenseCategory from '../models/ExpenseCategory.js';
import Sequence from '../models/Sequence.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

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
      .populate({ path: 'createdBy', select: 'name', model: User })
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

export const updateExpense = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { id } = req.params;
    const { categoryId, categoryName, amount, paymentMode, referenceNumber, notes, date } = req.body;

    const updateData = {};

    if (categoryId) updateData.categoryId = categoryId;
    if (categoryName) updateData.categoryName = categoryName;
    if (amount !== undefined && amount !== '') updateData.amount = Number(amount);
    if (paymentMode) updateData.paymentMode = paymentMode;
    if (referenceNumber !== undefined) updateData.referenceNumber = referenceNumber;
    if (notes !== undefined) updateData.notes = notes;
    if (date) updateData.date = new Date(date);

    if (Object.keys(updateData).length === 0) {
      throw new ApiError(400, 'At least one field is required to update an expense');
    }

    const expense = await Expense.findOneAndUpdate(
      { _id: id, businessId },
      updateData,
      { new: true }
    );

    if (!expense) {
      throw new ApiError(404, 'Expense not found');
    }

    res.status(200).json(new ApiResponse(200, { expense }, 'Expense updated successfully'));
  } catch (error) { next(error); }
};

export const deleteExpense = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { id } = req.params;

    const expense = await Expense.findOneAndDelete({ _id: id, businessId });
    if (!expense) {
      throw new ApiError(404, 'Expense not found');
    }

    res.status(200).json(new ApiResponse(200, {}, 'Expense deleted successfully'));
  } catch (error) { next(error); }
};

export const getCategories = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    let categories = await ExpenseCategory.find({ businessId });
    if (categories.length === 0) {
      const defaults = ['Rent', 'Salaries', 'Electricity', 'Office Supplies', 'Maintenance', 'Marketing', 'Tea & Refreshments', 'Miscellaneous'];
      categories = await ExpenseCategory.insertMany(defaults.map(name => ({ businessId, name })));
    }
    res.status(200).json(new ApiResponse(200, { categories }, 'Categories retrieved'));
  } catch (error) { next(error); }
};

export const createCategory = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const name = req.body?.name?.trim();
    if (!name) throw new ApiError(400, 'Category name is required');

    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicate = await ExpenseCategory.findOne({ businessId, name: new RegExp(`^${escaped}$`, 'i') });
    if (duplicate) throw new ApiError(400, `Expense category "${name}" already exists`);

    const category = await ExpenseCategory.create({ name, businessId });
    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_EXPENSE_CATEGORY',
      module: 'Expenses',
      details: `Created expense category ${name}`,
      ipAddress: req.ip
    });

    res.status(201).json(new ApiResponse(201, { category }, 'Category created'));
  } catch (error) { next(error); }
};

export const updateCategory = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { id } = req.params;
    const name = req.body?.name?.trim();
    if (!name) throw new ApiError(400, 'Category name is required');

    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicate = await ExpenseCategory.findOne({ _id: { $ne: id }, businessId, name: new RegExp(`^${escaped}$`, 'i') });
    if (duplicate) throw new ApiError(400, `Expense category "${name}" already exists`);

    const category = await ExpenseCategory.findOneAndUpdate(
      { _id: id, businessId },
      { name },
      { new: true }
    );
    if (!category) throw new ApiError(404, 'Expense category not found');

    res.status(200).json(new ApiResponse(200, { category }, 'Category updated'));
  } catch (error) { next(error); }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { id } = req.params;

    const inUse = await Expense.countDocuments({ businessId, categoryId: id });
    if (inUse > 0) {
      throw new ApiError(400, `Cannot delete category because it is used by ${inUse} expense(s)`);
    }

    const category = await ExpenseCategory.findOneAndDelete({ _id: id, businessId });
    if (!category) throw new ApiError(404, 'Expense category not found');

    res.status(200).json(new ApiResponse(200, {}, 'Category deleted'));
  } catch (error) { next(error); }
};