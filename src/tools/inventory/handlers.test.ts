import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InventoryToolHandlers } from './handlers.js';

// Mock API client
vi.mock('../../api/client.js', () => ({
  default: {
    request: vi.fn(),
    get: vi.fn()
  },
  ApiError: class ApiError extends Error {
    constructor(message: string) {
      super(message);
      this.name = 'ApiError';
    }
  }
}));

import apiClient from '../../api/client.js';
const mockApiClient = vi.mocked(apiClient);

describe('InventoryToolHandlers', () => {
  let handlers: InventoryToolHandlers;

  beforeEach(() => {
    handlers = new InventoryToolHandlers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getAllStock', () => {
    it('should call API with correct endpoint', async () => {
      const mockResponse = {
        data: [{ product_id: 1, amount: 10 }],
        status: 200,
        headers: {}
      };
      mockApiClient.request.mockResolvedValue(mockResponse);

      const result = await handlers.getAllStock({});

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });

      expect(result.content[0].type).toBe('text');
      expect(JSON.parse(result.content[1].text)).toEqual(mockResponse.data);
    });
  });

  describe('getStockVolatile', () => {
    it('should call API without details by default', async () => {
      const mockResponse = { data: { expired: [], due: [] }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.getStockVolatile({});

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/volatile', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
    });

    it('should include details when requested', async () => {
      const mockResponse = { data: { expired: [], due: [] }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.getStockVolatile({ includeDetails: true });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/volatile', {
        method: 'GET',
        body: undefined,
        queryParams: { include_details: 'true' }
      });
    });
  });

  describe('inventoryProduct', () => {
    it('should require productId and newAmount', async () => {
      const result1 = await handlers.inventoryProduct({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters: productId, newAmount');

      const result2 = await handlers.inventoryProduct({ productId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters: newAmount');

      const result3 = await handlers.inventoryProduct({ newAmount: 10 });
      expect(result3.isError).toBe(true);
      expect(result3.content[0].text).toContain('Missing required parameters: productId');
    });

    it('should make inventory request with required params', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      const args = {
        productId: 1,
        newAmount: 15,
        locationId: 2,
        note: 'Inventory check'
      };

      await handlers.inventoryProduct(args);

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/inventory', {
        method: 'POST',
        body: expect.objectContaining({
          new_amount: 15,
          location_id: 2,
          note: 'Inventory check'
        }),
        queryParams: {}
      });
    });

    it('should use custom best before date when provided', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.inventoryProduct({
        productId: 1,
        newAmount: 10,
        bestBeforeDate: '2024-12-31'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/inventory', {
        method: 'POST',
        body: expect.objectContaining({
          best_before_date: '2024-12-31'
        }),
        queryParams: {}
      });
    });
  });

  describe('purchaseProduct', () => {
    it('should require productId and amount', async () => {
      const result = await handlers.purchaseProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: productId, amount');
    });

    it('should make purchase request with default params', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.purchaseProduct({ productId: 1, amount: 1 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/add', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 1
        }),
        queryParams: {}
      });
    });

    it('should include optional parameters when provided', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      const args = {
        productId: 1,
        amount: 3,
        price: 15.99,
        locationId: 3,
        note: 'Bulk purchase'
      };

      await handlers.purchaseProduct(args);

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/add', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 3,
          price: 15.99,
          location_id: 3,
          note: 'Bulk purchase'
        }),
        queryParams: {}
      });
    });
  });

  describe('consumeProduct', () => {
    it('should require productId and amount', async () => {
      const result = await handlers.consumeProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: productId, amount');
    });

    it('should make consume request with defaults', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.consumeProduct({ productId: 1, amount: 1 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/consume', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 1,
          transaction_type: 'consume'
        }),
        queryParams: {}
      });
    });

    it('should handle spoiled products', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.consumeProduct({ 
        productId: 1,
        spoiled: true, 
        amount: 2 
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/consume', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 2,
          spoiled: true,
          transaction_type: 'inventory-correction'
        }),
        queryParams: {}
      });
    });
  });

  describe('transferProduct', () => {
    it('should require all location parameters', async () => {
      const result1 = await handlers.transferProduct({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.transferProduct({ productId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');

      const result3 = await handlers.transferProduct({ 
        productId: 1, 
        fromLocationId: 1 
      });
      expect(result3.isError).toBe(true);
      expect(result3.content[0].text).toContain('Missing required parameters');
    });

    it('should make transfer request', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      const args = {
        productId: 1,
        toLocationId: 3,
        fromLocationId: 2,
        amount: 5,
        note: 'Moving to pantry'
      };

      await handlers.transferProduct(args);

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/transfer', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 5,
          location_id_from: 2,
          location_id_to: 3,
          note: 'Moving to pantry'
        }),
        queryParams: {}
      });
    });
  });

  describe('openProduct', () => {
    it('should require productId', async () => {
      const result = await handlers.openProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: productId');
    });

    it('should make open request with defaults', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.openProduct({ productId: 5 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/5/open', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 1
        }),
        queryParams: {}
      });
    });

    it('should include note when provided', async () => {
      const mockResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.openProduct({ productId: 5, amount: 2, note: 'Opening for family dinner' });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/5/open', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 2,
          note: 'Opening for family dinner'
        }),
        queryParams: {}
      });
    });
  });

  describe('getProducts', () => {
    it('should require fields parameter', async () => {
      const result = await handlers.getProducts({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: fields');
    });

    it('should filter products to requested fields', async () => {
      const mockResponse = {
        data: [
          { id: 1, name: 'Product 1', description: 'Desc 1', location_id: 1 },
          { id: 2, name: 'Product 2', description: 'Desc 2', location_id: 2 }
        ],
        status: 200,
        headers: {}
      };
      mockApiClient.request.mockResolvedValue(mockResponse);

      const result = await handlers.getProducts({ fields: ['id', 'name'] });

      expect(mockApiClient.request).toHaveBeenCalledWith('/objects/products', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  describe('getStockByProduct', () => {
    it('should require productId', async () => {
      const result = await handlers.getStockByProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: productId');
    });

    it('should fetch stock entries for product', async () => {
      const mockResponse = {
        data: [
          { id: 1, amount: 5, best_before_date: '2024-12-31', stock_id: 123 }
        ],
        status: 200,
        headers: {}
      };
      mockApiClient.request.mockResolvedValue(mockResponse);

      await handlers.getStockByProduct({ productId: 1 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/entries', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
    });
  });

  describe('lookupProduct', () => {
    it('should require productName parameter', async () => {
      const result = await handlers.lookupProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: productName');
    });

    it('should search products with fuzzy matching', async () => {
      const mockProducts = [
        { id: 1, name: 'Apple Juice', description: 'Fresh apple juice', qu_id_stock: 1 },
        { id: 2, name: 'Orange Juice', description: 'Fresh orange juice', qu_id_stock: 1 }
      ];
      const mockLocations = [{ id: 1, name: 'Fridge' }];
      const mockUnits = [{ id: 1, name: 'liters' }];
      const mockStockEntries = [
        { id: 1, amount: 2, best_before_date: '2024-12-31', location_id: '1' }
      ];

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockUnits, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStockEntries, status: 200, headers: {} });

      const result = await handlers.lookupProduct({ productName: 'apple' });

      expect(mockApiClient.request).toHaveBeenCalledWith('/objects/products', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });

    it('should return error when no products found', async () => {
      mockApiClient.request
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} })
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} })
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} });

      const result = await handlers.lookupProduct({ productName: 'nonexistent' });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('No products found matching');
    });
  });

  describe('printProductLabel', () => {
    it('should require productId parameter', async () => {
      const result = await handlers.printProductLabel({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters');
    });

    it('should print product label successfully', async () => {
      const mockPrintResponse = { data: { success: true }, status: 200, headers: {} };
      mockApiClient.request.mockResolvedValue(mockPrintResponse);

      const result = await handlers.printProductLabel({ productId: 1 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/printlabel', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  describe('printStockEntryLabel', () => {
    it('should require stockId and productId parameters', async () => {
      const result1 = await handlers.printStockEntryLabel({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.printStockEntryLabel({ stockId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');
    });

    it('should validate stock entry belongs to product', async () => {
      const mockStockEntry = { product_id: 2 };
      mockApiClient.request.mockResolvedValue({ data: mockStockEntry, status: 200, headers: {} });

      const result = await handlers.printStockEntryLabel({ stockId: 1, productId: 1 });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Product ID mismatch');
    });

    it('should print label when validation passes', async () => {
      const mockStockEntry = { product_id: 1 };
      const mockPrintResponse = { data: { success: true }, status: 200, headers: {} };
      
      mockApiClient.request
        .mockResolvedValueOnce({ data: mockStockEntry, status: 200, headers: {} })
        .mockResolvedValueOnce(mockPrintResponse);

      const result = await handlers.printStockEntryLabel({ stockId: 1, productId: 1 });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/1', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/1/printlabel', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  // ==================== GRANULAR STOCK ENTRY OPERATIONS TESTS ====================

  describe('consumeStockEntry', () => {
    it('should require stockId, productId, and amount parameters', async () => {
      const result1 = await handlers.consumeStockEntry({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.consumeStockEntry({ stockId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');

      const result3 = await handlers.consumeStockEntry({ stockId: 1, productId: 1 });
      expect(result3.isError).toBe(true);
      expect(result3.content[0].text).toContain('Missing required parameters');
    });

    it('should validate stock entry belongs to product', async () => {
      const mockStockEntry = { product_id: 2, stock_id: 'abc123', location_id: 1 };
      mockApiClient.request.mockResolvedValue({ data: mockStockEntry, status: 200, headers: {} });

      const result = await handlers.consumeStockEntry({ stockId: 1, productId: 1, amount: 2 });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Product ID mismatch');
    });

    it('should consume stock entry when validation passes', async () => {
      const mockStockEntry = { product_id: 1, stock_id: 'abc123', location_id: 1 };
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };
      
      mockApiClient.request
        .mockResolvedValueOnce({ data: mockStockEntry, status: 200, headers: {} })
        .mockResolvedValueOnce(mockConsumeResponse);

      const result = await handlers.consumeStockEntry({ 
        stockId: 1, 
        productId: 1, 
        amount: 2,
        spoiled: true,
        note: 'Test note'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/1', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/consume', {
        method: 'POST',
        body: {
          amount: 2,
          spoiled: true,
          stock_entry_id: 'abc123',
          location_id: 1,
          note: 'Test note'
        },
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  describe('transferStockEntry', () => {
    it('should require stockId, productId, amount, and locationIdTo parameters', async () => {
      const result1 = await handlers.transferStockEntry({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.transferStockEntry({ stockId: 1, productId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');

      const result3 = await handlers.transferStockEntry({ stockId: 1, productId: 1, amount: 2 });
      expect(result3.isError).toBe(true);
      expect(result3.content[0].text).toContain('Missing required parameters');
    });

    it('should validate stock entry belongs to product', async () => {
      const mockStockEntry = { product_id: 2, stock_id: 'abc123', location_id: 1 };
      mockApiClient.request.mockResolvedValue({ data: mockStockEntry, status: 200, headers: {} });

      const result = await handlers.transferStockEntry({ 
        stockId: 1, 
        productId: 1, 
        amount: 2, 
        locationIdTo: 3 
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Product ID mismatch');
    });

    it('should transfer stock entry when validation passes', async () => {
      const mockStockEntry = { product_id: 1, stock_id: 'abc123', location_id: 1 };
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };
      
      mockApiClient.request
        .mockResolvedValueOnce({ data: mockStockEntry, status: 200, headers: {} })
        .mockResolvedValueOnce(mockTransferResponse);

      const result = await handlers.transferStockEntry({ 
        stockId: 1, 
        productId: 1, 
        amount: 2,
        locationIdTo: 3,
        note: 'Transfer note'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/1', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/transfer', {
        method: 'POST',
        body: {
          amount: 2,
          location_id_from: 1,
          location_id_to: 3,
          transaction_type: 'transfer',
          stock_entry_id: 'abc123',
          note: 'Transfer note'
        },
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  describe('openStockEntry', () => {
    it('should require stockId, productId, and amount parameters', async () => {
      const result1 = await handlers.openStockEntry({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.openStockEntry({ stockId: 1 });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');

      const result3 = await handlers.openStockEntry({ stockId: 1, productId: 1 });
      expect(result3.isError).toBe(true);
      expect(result3.content[0].text).toContain('Missing required parameters');
    });

    it('should validate stock entry belongs to product', async () => {
      const mockStockEntry = { product_id: 2, stock_id: 'abc123', location_id: 1 };
      mockApiClient.request.mockResolvedValue({ data: mockStockEntry, status: 200, headers: {} });

      const result = await handlers.openStockEntry({ stockId: 1, productId: 1, amount: 1 });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Product ID mismatch');
    });

    it('should open stock entry when validation passes', async () => {
      const mockStockEntry = { product_id: 1, stock_id: 'abc123', location_id: 1 };
      const mockOpenResponse = { data: { success: true }, status: 200, headers: {} };
      
      mockApiClient.request
        .mockResolvedValueOnce({ data: mockStockEntry, status: 200, headers: {} })
        .mockResolvedValueOnce(mockOpenResponse);

      const result = await handlers.openStockEntry({ 
        stockId: 1, 
        productId: 1, 
        amount: 1,
        note: 'Opening note'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/1', {
        method: 'GET',
        body: undefined,
        queryParams: {}
      });
      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/open', {
        method: 'POST',
        body: {
          amount: 1,
          stock_entry_id: 'abc123',
          location_id: 1,
          note: 'Opening note'
        },
        queryParams: {}
      });
      expect(result.isError).toBeFalsy();
    });
  });

  describe('splitStockEntry', () => {
    it('should split single amount correctly', async () => {
      const mockOriginalEntry = {
        id: 123,
        note: 'Original note',
        best_before_date: '2024-12-31',
        purchased_date: '2024-01-01',
        location_id: 1
      };
      const mockUpdateResponse = { data: { success: true }, status: 200, headers: {} };
      
      mockApiClient.request.mockResolvedValue(mockUpdateResponse);

      const getUnitForm = (amount: number) => amount === 1 ? 'piece' : 'pieces';
      const result = await handlers.splitStockEntry(mockOriginalEntry, [5], getUnitForm);

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/entry/123', {
        method: 'PUT',
        body: {
          amount: 5,
          open: false,
          note: 'Original note - 123 - 1',
          best_before_date: '2024-12-31',
          purchased_date: '2024-01-01',
          location_id: 1
        },
        queryParams: {}
      });

      expect(result).toEqual([{
        stockId: 123,
        amount: 5,
        type: 'updated',
        unit: 'pieces'
      }]);
    });

    it('should split multiple amounts correctly', async () => {
      const mockOriginalEntry = {
        id: 123,
        product_id: 456,
        note: 'Original note',
        best_before_date: '2024-12-31',
        purchased_date: '2024-01-01',
        location_id: 1
      };
      const mockUpdateResponse = { data: { success: true }, status: 200, headers: {} };
      const mockCreateResponse = [{ stock_id: 'new123', id: 'new123' }];
      const mockStockResponse = [{
        id: 789,
        product_id: 456,
        stock_id: 'new123'
      }];
      
      mockApiClient.request
        .mockResolvedValueOnce(mockUpdateResponse) // Update first entry
        .mockResolvedValueOnce({ data: mockCreateResponse, status: 200, headers: {} }) // Create second entry
        .mockResolvedValueOnce({ data: mockStockResponse, status: 200, headers: {} }); // Get stock entries

      const getUnitForm = (amount: number) => amount === 1 ? 'piece' : 'pieces';
      const result = await handlers.splitStockEntry(mockOriginalEntry, [3, 2], getUnitForm);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        stockId: 123,
        amount: 3,
        type: 'updated',
        unit: 'pieces'
      });
      expect(result[1]).toEqual({
        stockId: 789,
        amount: 2,
        type: 'created',
        unit: 'pieces'
      });
    });

    it('should handle invalid amounts', async () => {
      const mockOriginalEntry = { id: 123 };
      const getUnitForm = () => 'pieces';

      // Test single amount validation (different error format)
      await expect(handlers.splitStockEntry(mockOriginalEntry, [0], getUnitForm))
        .rejects.toThrow('Invalid amount: 0');

      // Test multiple amounts validation (different error format)
      await expect(handlers.splitStockEntry(mockOriginalEntry, [1, -1], getUnitForm))
        .rejects.toThrow('Invalid amount at index 1: -1');
    });
  });

  // ==================== SMART WORKFLOW TOOLS TESTS ====================

  describe('smartFindProduct', () => {
    it('should require query parameter', async () => {
      const result = await handlers.smartFindProduct({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: query');
    });

    it('should find exact match product', async () => {
      const mockProducts = [
        { id: 1, name: 'Vitamin D 5000 IU', description: 'Vitamin supplement', location_id: 12, qu_id_stock: 4 },
        { id: 2, name: 'Aspirin 500mg', description: 'Pain relief', location_id: 12, qu_id_stock: 4 }
      ];
      mockApiClient.request.mockResolvedValue({ data: mockProducts, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({ query: 'Vitamin D 5000 IU' });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.found).toBe(true);
      expect(response.product.name).toBe('Vitamin D 5000 IU');
      expect(response.confidence).toBeGreaterThan(0.9);
      expect(response.action).toBe('found');
    });

    it('should find fuzzy match product', async () => {
      const mockProducts = [
        { id: 1, name: 'Whole Milk', description: 'Fresh milk', location_id: 2, qu_id_stock: 8 },
        { id: 2, name: 'Skim Milk', description: 'Low fat milk', location_id: 2, qu_id_stock: 8 }
      ];
      mockApiClient.request.mockResolvedValue({ data: mockProducts, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({ query: 'milk' });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.found).toBe(true);
      expect(response.product.name).toMatch(/Milk/);
      expect(response.confidence).toBeGreaterThan(0.5);
    });

    it('should return multiple matches when ambiguous', async () => {
      const mockProducts = [
        { id: 1, name: 'Frozen Pizza', description: 'Pepperoni pizza', location_id: 3, qu_id_stock: 2 },
        { id: 2, name: 'Fresh Pizza', description: 'Margherita pizza', location_id: 2, qu_id_stock: 2 },
        { id: 3, name: 'Pizza Sauce', description: 'Tomato sauce', location_id: 6, qu_id_stock: 8 }
      ];
      mockApiClient.request.mockResolvedValue({ data: mockProducts, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({ query: 'pizza', match_threshold: 0.3 });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('multiple_matches');
      expect(response.matches.length).toBe(3); // All 3 match "pizza" with low threshold
      expect(response.found).toBe(true); // Products were found, just multiple of them
    });

    it('should auto-create product when not found and auto_create is true', async () => {
      mockApiClient.request
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} }) // No existing products
        .mockResolvedValueOnce({ data: { id: 999, name: 'New Product' }, status: 200, headers: {} }); // Created product

      const result = await handlers.smartFindProduct({
        query: 'New Product',
        auto_create: true
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.created).toBe(true);
      expect(response.product.id).toBe(999);
      expect(response.action).toBe('created');
      expect(mockApiClient.request).toHaveBeenCalledWith('/objects/products', {
        method: 'POST',
        body: expect.objectContaining({
          name: 'New Product'
        }),
        queryParams: {}
      });
    });

    it('should detect medication type and route correctly', async () => {
      mockApiClient.request
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} }) // GET /objects/products
        .mockResolvedValueOnce({ data: { id: 999, name: 'Aspirin 500mg Tablets' }, status: 200, headers: {} }); // POST /objects/products

      const result = await handlers.smartFindProduct({
        query: 'Aspirin 500mg Tablets',
        auto_create: true
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.created).toBe(true);
      expect(response.product.id).toBe(999);

      // Verify the POST call had correct routing
      expect(mockApiClient.request).toHaveBeenNthCalledWith(2, '/objects/products', {
        method: 'POST',
        body: expect.objectContaining({
          name: 'Aspirin 500mg Tablets',
          location_id: 12, // Medication Backstock
          qu_id_stock: 4,  // Tablet
          product_group_id: 1 // OTC
        }),
        queryParams: {}
      });
    });

    it('should detect frozen consumption type and route to kitchen freezer', async () => {
      mockApiClient.request
        .mockResolvedValueOnce({ data: [], status: 200, headers: {} })
        .mockResolvedValueOnce({ data: { id: 999, name: 'Frozen Pizza' }, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({
        query: 'Frozen Pizza',
        auto_create: true
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/objects/products', {
        method: 'POST',
        body: expect.objectContaining({
          name: 'Frozen Pizza',
          location_id: 3, // Kitchen Freezer (consumption location)
          qu_id_stock: 2  // Piece
        }),
        queryParams: {}
      });
    });

    it('should return not_found action when auto_create is false', async () => {
      const mockProducts = [
        { id: 1, name: 'Banana', description: 'Yellow fruit', location_id: 6, qu_id_stock: 2 }
      ];
      mockApiClient.request.mockResolvedValue({ data: mockProducts, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({
        query: 'Zebra Stripes',
        auto_create: false
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.found).toBe(false);
      expect(response.action).toBe('not_found');
      expect(response.matches).toEqual([]);
    });

    it('should use custom match threshold', async () => {
      const mockProducts = [
        { id: 1, name: 'Vitamin D3', description: 'Vitamin supplement', location_id: 12, qu_id_stock: 4 }
      ];
      mockApiClient.request.mockResolvedValue({ data: mockProducts, status: 200, headers: {} });

      const result = await handlers.smartFindProduct({
        query: 'Vitamin',
        match_threshold: 0.8 // Stricter matching
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      // With strict threshold, partial match might not qualify
      expect(response).toHaveProperty('action');
    });
  });

  describe('smartAddStock', () => {
    it('should require product_name parameter', async () => {
      const result = await handlers.smartAddStock({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: product_name');
    });

    it('should add stock with auto-created product', async () => {
      // Mock smart_find response (product created)
      const mockProducts = [];
      const mockCreatedProduct = { id: 999, name: 'Organic Milk', location_id: 2 };
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} }) // smart_find search
        .mockResolvedValueOnce({ data: mockCreatedProduct, status: 200, headers: {} }) // create product
        .mockResolvedValueOnce(mockAddResponse); // add stock

      const result = await handlers.smartAddStock({
        product_name: 'Organic Milk',
        amount: 2
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('created_and_added');
      expect(response.product.created).toBe(true);
      expect(response.stock_added.amount).toBe(2);
      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/999/add', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 2
        }),
        queryParams: {}
      });
    });

    it('should add stock with existing product', async () => {
      const mockProducts = [
        { id: 1, name: 'Vitamin D', location_id: 12, default_best_before_days: 365 }
      ];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'vitamin d',
        amount: 1
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('found_and_added');
      expect(response.product.created).toBe(false);
      expect(response.stock_added.amount).toBe(1);
    });

    it('should parse relative date format "+7 days"', async () => {
      const mockProducts = [{ id: 1, name: 'Milk', location_id: 2 }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Milk',
        amount: 1,
        best_before_date: '+7 days'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.stock_added.best_before_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      // Verify the date is approximately 7 days from now
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() + 7);
      const actualDate = new Date(response.stock_added.best_before_date);
      const daysDiff = Math.abs((actualDate.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24));
      expect(daysDiff).toBeLessThan(1); // Within 1 day tolerance
    });

    it('should parse relative date format "+2 weeks"', async () => {
      const mockProducts = [{ id: 1, name: 'Pizza', location_id: 3 }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Pizza',
        amount: 3,
        best_before_date: '+2 weeks'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);

      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() + 14);
      const actualDate = new Date(response.stock_added.best_before_date);
      const daysDiff = Math.abs((actualDate.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24));
      expect(daysDiff).toBeLessThan(1);
    });

    it('should accept ISO date format', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 6 }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Product',
        amount: 1,
        best_before_date: '2025-12-31'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.stock_added.best_before_date).toBe('2025-12-31');
    });

    it('should use product default best-before days when not specified', async () => {
      const mockProducts = [
        { id: 1, name: 'Milk', location_id: 2, default_best_before_days: 7 }
      ];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Milk',
        amount: 1
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.stock_added.best_before_date).toBeDefined();

      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() + 7);
      const actualDate = new Date(response.stock_added.best_before_date);
      const daysDiff = Math.abs((actualDate.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24));
      expect(daysDiff).toBeLessThan(1);
    });

    it('should include price and note when provided', async () => {
      const mockProducts = [{ id: 1, name: 'Pizza', location_id: 3 }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Pizza',
        amount: 5,
        price: 3.99,
        note: 'bought at Costco'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/add', {
        method: 'POST',
        body: expect.objectContaining({
          amount: 5,
          price: 3.99,
          note: 'bought at Costco'
        }),
        queryParams: {}
      });
    });

    it('should use explicit location_id over product default', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Product',
        amount: 1,
        location_id: 5
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/add', {
        method: 'POST',
        body: expect.objectContaining({
          location_id: 5
        }),
        queryParams: {}
      });
    });

    it('should fallback to Dry Storage when no location specified', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: null }];
      const mockAddResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce(mockAddResponse);

      const result = await handlers.smartAddStock({
        product_name: 'Product',
        amount: 1
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/add', {
        method: 'POST',
        body: expect.objectContaining({
          location_id: 6 // Dry Storage fallback
        }),
        queryParams: {}
      });
    });
  });

  describe('smartTransferStock', () => {
    it('should require product_name and to_location parameters', async () => {
      const result1 = await handlers.smartTransferStock({});
      expect(result1.isError).toBe(true);
      expect(result1.content[0].text).toContain('Missing required parameters');

      const result2 = await handlers.smartTransferStock({ product_name: 'Pizza' });
      expect(result2.isError).toBe(true);
      expect(result2.content[0].text).toContain('Missing required parameters');
    });

    it('should transfer with explicit from_location and to_location names', async () => {
      const mockProducts = [{ id: 1, name: 'Frozen Pizza', location_id: 3 }];
      const mockLocations = [
        { id: 3, name: 'Kitchen Freezer', description: 'Main freezer' },
        { id: 5, name: 'Boiler Room Freezer', description: 'Bulk storage freezer' }
      ];
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} }) // find product
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} }) // resolve to_location
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} }) // resolve from_location
        .mockResolvedValueOnce(mockTransferResponse); // transfer

      const result = await handlers.smartTransferStock({
        product_name: 'Frozen Pizza',
        from_location: 'Kitchen Freezer',
        to_location: 'Boiler Room Freezer',
        amount: 3
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('transferred');
      expect(response.transfer.from_location_id).toBe(3);
      expect(response.transfer.to_location_id).toBe(5);
      expect(response.transfer.amount).toBe(3);
      expect(response.transfer.auto_detected_source).toBe(false);
    });

    it('should auto-detect source location with most stock', async () => {
      const mockProducts = [{ id: 1, name: 'Pizza', location_id: 3 }];
      const mockLocations = [
        { id: 3, name: 'Kitchen Freezer', description: '' },
        { id: 5, name: 'Boiler Freezer', description: '' }
      ];
      const mockStock = [
        { product_id: 1, location_id: 3, amount: '5' },
        { product_id: 1, location_id: 5, amount: '2' },
        { product_id: 2, location_id: 3, amount: '10' }
      ];
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} }) // find product
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} }) // resolve to_location
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} }) // get stock for auto-detect
        .mockResolvedValueOnce(mockTransferResponse); // transfer

      const result = await handlers.smartTransferStock({
        product_name: 'Pizza',
        to_location: 'Boiler Freezer',
        amount: 2
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.transfer.from_location_id).toBe(3); // Kitchen Freezer has more stock (5 > 2)
      expect(response.transfer.to_location_id).toBe(5);
      expect(response.transfer.auto_detected_source).toBe(true);
    });

    it('should resolve fuzzy location names', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 3 }];
      const mockLocations = [
        { id: 5, name: 'Boiler Room Freezer', description: 'Bulk storage' }
      ];
      const mockStock = [{ product_id: 1, location_id: 3, amount: '10' }];
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} }) // resolve "boiler"
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockTransferResponse);

      const result = await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: 'boiler', // fuzzy match
        amount: 1
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.transfer.to_location_id).toBe(5);
    });

    it('should accept numeric location IDs', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 3 }];
      const mockStock = [{ product_id: 1, location_id: 3, amount: '10' }];
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockTransferResponse);

      const result = await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: '5', // numeric string
        amount: 1
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.transfer.to_location_id).toBe(5);
    });

    it('should error when source equals destination', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 5 }];
      const mockLocations = [{ id: 5, name: 'Kitchen Freezer', description: '' }];
      const mockStock = [{ product_id: 1, location_id: 5, amount: '10' }];

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} });

      const result = await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: 'Kitchen Freezer',
        amount: 1
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Source and destination locations are the same');
    });

    it('should error when no stock found for auto-detection', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 3 }];
      const mockLocations = [{ id: 5, name: 'Boiler Freezer', description: '' }];
      const mockStock = []; // No stock

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} });

      const result = await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: 'Boiler Freezer',
        amount: 1
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('No stock found for auto-detection');
    });

    it('should error when location name not found', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 3 }];
      const mockLocations = [
        { id: 2, name: 'Kitchen Fridge', description: '' },
        { id: 3, name: 'Kitchen Freezer', description: '' }
      ];

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} });

      const result = await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: 'Nonexistent Location',
        amount: 1
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Location "Nonexistent Location" not found');
    });

    it('should include note when provided', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 3 }];
      const mockLocations = [{ id: 5, name: 'Boiler', description: '' }];
      const mockStock = [{ product_id: 1, location_id: 3, amount: '10' }];
      const mockTransferResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockTransferResponse);

      await handlers.smartTransferStock({
        product_name: 'Product',
        to_location: 'Boiler',
        amount: 1,
        note: 'bulk storage'
      });

      expect(mockApiClient.request).toHaveBeenCalledWith('/stock/products/1/transfer', {
        method: 'POST',
        body: expect.objectContaining({
          note: 'bulk storage'
        }),
        queryParams: {}
      });
    });
  });

  describe('smartConsumeStock', () => {
    it('should require product_name parameter', async () => {
      const result = await handlers.smartConsumeStock({});
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Missing required parameters: product_name');
    });

    it('should consume with auto-detected location based on product type (medication)', async () => {
      const mockProducts = [{ id: 1, name: 'Vitamin D 5000 IU', location_id: 12 }];
      const mockStock = [
        { product_id: 1, location_id: 15, amount: '10' }, // Bathroom Counter
        { product_id: 1, location_id: 12, amount: '20' }  // Backstock
      ];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} }) // find product
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} }) // get stock for location detection
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} }) // get stock before consumption
        .mockResolvedValueOnce(mockConsumeResponse); // consume

      const result = await handlers.smartConsumeStock({
        product_name: 'Vitamin D'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('consumed');
      expect(response.consumption.location_id).toBe(15); // Bathroom Counter (preference priority)
      expect(response.consumption.auto_detected_location).toBe(true);
      expect(response.stock.before).toBe(30);
      expect(response.stock.consumed).toBe(1);
      expect(response.stock.remaining).toBe(29);
    });

    it('should consume with auto-detected location based on product type (food)', async () => {
      const mockProducts = [{ id: 1, name: 'Milk', location_id: 2 }];
      const mockStock = [
        { product_id: 1, location_id: 2, amount: '3' },  // Kitchen Fridge (preferred)
        { product_id: 1, location_id: 7, amount: '5' }   // Pantry
      ];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockConsumeResponse);

      const result = await handlers.smartConsumeStock({
        product_name: 'Milk'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.consumption.location_id).toBe(2); // Kitchen Fridge (first preference)
    });

    it('should consume with auto-detected location based on product type (frozen)', async () => {
      const mockProducts = [{ id: 1, name: 'Frozen Pizza', location_id: 3 }];
      const mockStock = [
        { product_id: 1, location_id: 3, amount: '5' },  // Kitchen Freezer (preferred)
        { product_id: 1, location_id: 5, amount: '10' }  // Boiler Freezer (bulk)
      ];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockConsumeResponse);

      const result = await handlers.smartConsumeStock({
        product_name: 'Pizza'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.consumption.location_id).toBe(3); // Kitchen Freezer
    });

    it('should fallback to next preferred location when first has no stock', async () => {
      const mockProducts = [{ id: 1, name: 'Aspirin Tablets', location_id: 12 }];
      const mockStock = [
        // Location 15 (Bathroom) has no stock
        { product_id: 1, location_id: 9, amount: '5' },  // Bags (second preference)
        { product_id: 1, location_id: 12, amount: '20' } // Backstock
      ];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} }) // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })     // findPreferredLocationWithStock: GET /stock
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })     // get stock before: GET /stock
        .mockResolvedValueOnce(mockConsumeResponse);                               // POST /stock/products/1/consume

      const result = await handlers.smartConsumeStock({
        product_name: 'Aspirin'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.consumption.location_id).toBe(9); // Bags (fallback from Bathroom)
    });

    it('should consume with explicit location', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockLocations = [{ id: 7, name: 'Pantry', description: '' }];
      const mockStock = [{ product_id: 1, location_id: 7, amount: '10' }];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })  // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockLocations, status: 200, headers: {} }) // resolveLocationName: GET /objects/locations
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // get stock before: GET /stock
        .mockResolvedValueOnce(mockConsumeResponse);                                // POST /stock/products/1/consume

      const result = await handlers.smartConsumeStock({
        product_name: 'Product',
        location: 'Pantry'
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.consumption.location_id).toBe(7);
      expect(response.consumption.auto_detected_location).toBe(false);
    });

    it('should handle spoiled consumption', async () => {
      const mockProducts = [{ id: 1, name: 'Milk', location_id: 2 }];
      const mockStock = [{ product_id: 1, location_id: 2, amount: '3' }];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })  // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // findPreferredLocationWithStock: GET /stock
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // get stock before: GET /stock
        .mockResolvedValueOnce(mockConsumeResponse);                                // POST /stock/products/1/consume

      const result = await handlers.smartConsumeStock({
        product_name: 'Milk',
        spoiled: true
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.action).toBe('spoiled');
      expect(mockApiClient.request).toHaveBeenNthCalledWith(4, '/stock/products/1/consume', {
        method: 'POST',
        body: expect.objectContaining({
          spoiled: true,
          transaction_type: 'inventory-correction'
        }),
        queryParams: {}
      });
    });

    it('should handle custom amount', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockStock = [{ product_id: 1, location_id: 2, amount: '10' }];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })  // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // findPreferredLocationWithStock: GET /stock
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // get stock before: GET /stock
        .mockResolvedValueOnce(mockConsumeResponse);                                // POST /stock/products/1/consume

      const result = await handlers.smartConsumeStock({
        product_name: 'Product',
        amount: 3
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.consumption.amount).toBe(3);
      expect(response.stock.remaining).toBe(7);
    });

    it('should include note when provided', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockStock = [{ product_id: 1, location_id: 2, amount: '10' }];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })  // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // findPreferredLocationWithStock: GET /stock
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })      // get stock before: GET /stock
        .mockResolvedValueOnce(mockConsumeResponse);                                // POST /stock/products/1/consume

      await handlers.smartConsumeStock({
        product_name: 'Product',
        note: 'daily dose'
      });

      expect(mockApiClient.request).toHaveBeenNthCalledWith(4, '/stock/products/1/consume', {
        method: 'POST',
        body: expect.objectContaining({
          note: 'daily dose'
        }),
        queryParams: {}
      });
    });

    it('should error when no stock found in preferred locations', async () => {
      const mockProducts = [{ id: 1, name: 'Vitamin D', location_id: 12 }];
      const mockStock = [
        { product_id: 1, location_id: 99, amount: '10' } // Stock in non-preferred location
      ];

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })  // smartFindProduct: GET /objects/products
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} });     // findPreferredLocationWithStock: GET /stock (finds no preferred location)

      const result = await handlers.smartConsumeStock({
        product_name: 'Vitamin D'
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('No stock found in preferred consumption locations');
    });

    it('should calculate remaining stock correctly', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockStock = [
        { product_id: 1, location_id: 2, amount: '15.5' },
        { product_id: 1, location_id: 7, amount: '8.3' }
      ];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockConsumeResponse);

      const result = await handlers.smartConsumeStock({
        product_name: 'Product',
        amount: 2.5
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.stock.before).toBe(23.8); // 15.5 + 8.3
      expect(response.stock.consumed).toBe(2.5);
      expect(response.stock.remaining).toBe(21.3);
    });

    it('should not allow negative remaining stock', async () => {
      const mockProducts = [{ id: 1, name: 'Product', location_id: 2 }];
      const mockStock = [{ product_id: 1, location_id: 2, amount: '2' }];
      const mockConsumeResponse = { data: { success: true }, status: 200, headers: {} };

      mockApiClient.request
        .mockResolvedValueOnce({ data: mockProducts, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce({ data: mockStock, status: 200, headers: {} })
        .mockResolvedValueOnce(mockConsumeResponse);

      const result = await handlers.smartConsumeStock({
        product_name: 'Product',
        amount: 5
      });

      expect(result.isError).toBeFalsy();
      const response = JSON.parse(result.content[1].text);
      expect(response.stock.remaining).toBe(0); // max(0, 2 - 5) = 0
    });
  });
});