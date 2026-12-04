import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import {
  ArrowPathIcon,
  CubeIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  PlusIcon,
  ShoppingCartIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { getProducts } from "../../../services/productService";
import { getAllCustomers } from "../../../services/customerService";
import salesOrderService from "../../../services/salesOrderService";

const PAYMENT_METHODS = ["Cash", "Card", "UPI", "Bank Transfer", "Credit"];

const Sell = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [taxRate, setTaxRate] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notes, setNotes] = useState("");
  const [lastOrder, setLastOrder] = useState(null);

  const fetchPosData = async () => {
    setLoadingProducts(true);
    try {
      const [productsRes, customersRes] = await Promise.all([
        getProducts(200, 0, "", { isActive: "true" }),
        getAllCustomers({ limit: 500, offset: 0, isActive: "true" }),
      ]);
      const prodList = Array.isArray(productsRes?.data) ? productsRes.data : [];
      const custList = Array.isArray(customersRes?.data) ? customersRes.data : [];
      setProducts(prodList);
      setCustomers(custList);
      if (custList.length > 0 && !customerId) {
        setCustomerId(String(custList[0].Id));
      }
    } catch (error) {
      console.error("Failed to load POS catalog:", error);
      toast.error(error.response?.data?.message || "Failed to load products or customers");
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    fetchPosData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => {
    const names = new Set();
    products.forEach((p) => {
      if (p.CategoryName) names.add(p.CategoryName);
    });
    return Array.from(names).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory = !selectedCategory || p.CategoryName === selectedCategory;
      const matchesQuery =
        !query ||
        String(p.ProductName || "").toLowerCase().includes(query) ||
        String(p.ProductCode || "").toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [products, searchTerm, selectedCategory]);

  const addToCart = (product) => {
    const unitPrice = parseFloat(product.Price || 0);
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.Id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.Id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: product.Id,
          name: product.ProductName,
          code: product.ProductCode,
          unitPrice,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQuantity = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const safeDiscount = Math.max(0, Math.min(Number(discountAmount) || 0, subtotal));
  const taxableAmount = Math.max(0, subtotal - safeDiscount);
  const taxAmount = (taxableAmount * Math.max(0, Number(taxRate) || 0)) / 100;
  const grandTotal = taxableAmount + taxAmount;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!customerId) {
      toast.error("Please select a customer");
      return;
    }
    if (cart.length === 0) {
      toast.error("Add at least one product to the cart");
      return;
    }

    const itemsSummary = cart
      .map((item) => `${item.name} (${item.code || item.productId}) x${item.quantity} @ ₹${item.unitPrice.toFixed(2)}`)
      .join("; ");
    const orderNotes = notes.trim() ? `${notes.trim()} | Items: ${itemsSummary}` : `POS Items: ${itemsSummary}`;

    setSubmitting(true);
    try {
      const result = await salesOrderService.createSalesOrder({
        CustomerId: Number(customerId),
        OrderDate: new Date().toISOString().split("T")[0],
        Status: "Confirmed",
        Priority: "Normal",
        TotalAmount: Number(grandTotal.toFixed(2)),
        TaxAmount: Number(taxAmount.toFixed(2)),
        DiscountAmount: Number(safeDiscount.toFixed(2)),
        PaymentMethod: paymentMethod,
        Notes: orderNotes,
      });

      const created = result?.data || result;
      setLastOrder(created);
      setCart([]);
      setDiscountAmount(0);
      setNotes("");
      toast.success(
        created?.OrderNumber
          ? `Sale completed (${created.OrderNumber})`
          : "Sale order created successfully"
      );
    } catch (error) {
      console.error("POS checkout failed:", error);
      toast.error(error.response?.data?.message || "Failed to complete sale");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full p-3 sm:p-4">
      <Toaster position="top-right" />

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sell (POS)</h1>
          <p className="text-sm text-gray-500 mt-1">
            Create quick point-of-sale transactions and generate sales orders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchPosData}
            className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/Admin/ERP/SalesOrders")}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            View Sales Orders
          </button>
        </div>
      </div>

      {lastOrder && (
        <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-green-800">
            <span className="font-semibold">Last sale recorded:</span>{" "}
            {lastOrder.OrderNumber || `Order #${lastOrder.Id}`} — ₹
            {Number(lastOrder.TotalAmount || 0).toFixed(2)} ({lastOrder.PaymentMethod || "Cash"})
          </div>
          <button
            type="button"
            onClick={() => setLastOrder(null)}
            className="text-xs font-medium text-green-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product Catalog */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products by name or SKU..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none sm:w-52"
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          {loadingProducts ? (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 flex justify-center items-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
              <CubeIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-base font-semibold text-gray-700">No matching products</p>
              <p className="text-sm text-gray-500 mt-1">
                Try clearing your search filter or add products first.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((product) => {
                const stockQty = Number(product.StockQuantity ?? 0);
                const price = parseFloat(product.Price || 0);
                return (
                  <div
                    key={product.Id}
                    className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-col justify-between hover:border-blue-400 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {product.ProductCode || `PRD-${product.Id}`}
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                            stockQty > 0
                              ? "bg-green-100 text-green-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          Stock: {stockQty}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-gray-900 line-clamp-2">
                        {product.ProductName}
                      </h3>
                      <p className="text-xs text-gray-500 mt-1">
                        {product.CategoryName || "General"}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-base font-bold text-gray-900">
                        ₹{price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: POS Cart & Checkout */}
        <div className="lg:col-span-1 erp-form-scope">
          <form
            onSubmit={handleCheckout}
            className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sticky top-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCartIcon className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-bold text-gray-900">Current Order</h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-medium text-red-600 hover:text-red-700"
                >
                  Clear Cart
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">
                Customer *
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="">Select customer...</option>
                {customers.map((customer) => (
                  <option key={customer.Id} value={customer.Id}>
                    {customer.Name}
                    {customer.Phone ? ` (${customer.Phone})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
              {cart.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-500">
                  No items in cart yet. Click Add on any product.
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.productId} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        ₹{item.unitPrice.toFixed(2)} × {item.quantity} = ₹
                        {(item.unitPrice * item.quantity).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, -1)}
                        className="p-1 rounded border border-gray-300 hover:bg-gray-100"
                        aria-label="Decrease quantity"
                      >
                        <MinusIcon className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, 1)}
                        className="p-1 rounded border border-gray-300 hover:bg-gray-100"
                        aria-label="Increase quantity"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="p-1 text-red-500 hover:text-red-700 ml-1"
                        aria-label="Remove item"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="erp-form-grid">
              <div>
                <label className="erp-form-label">Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full"
                />
              </div>
              <div>
                <label className="erp-form-label">Tax (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full"
                />
              </div>
              <div>
                <label className="erp-form-label">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>
              <div className="erp-form-grid-full col-span-full">
                <label className="erp-form-label">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional counter reference or remarks"
                  className="w-full"
                />
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-3 space-y-1.5 text-sm border border-gray-200">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Discount</span>
                <span>-₹{safeDiscount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax</span>
                <span>₹{taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-gray-900 pt-2 border-t border-gray-200">
                <span>Grand Total</span>
                <span>₹{grandTotal.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-2.5 px-4 btn-brand-primary text-white rounded-lg font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {submitting ? "Processing Sale..." : `Complete Sale (₹${grandTotal.toFixed(2)})`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Sell;
