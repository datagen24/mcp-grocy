import { BaseToolHandler } from '../base.js';
import { ToolResult, ToolHandler } from '../types.js';
import Fuse from 'fuse.js';

export class InventoryToolHandlers extends BaseToolHandler {
  // ==================== PRODUCT MANAGEMENT ====================

  public smartFindProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { query, auto_create = false, create_params = {}, match_threshold = 0.6 } = args || {};

      // Validate required parameters
      this.validateRequired({ query }, ['query']);

      // Fetch all products for fuzzy search
      const products = await this.apiCall('/objects/products');

      if (!Array.isArray(products) || products.length === 0) {
        // No products in system
        if (auto_create) {
          return await this.createProductFromQuery(query, create_params);
        }
        return this.createSuccess({
          found: false,
          matches: [],
          action: 'no_products_in_system',
          message: 'No products found in system. Set auto_create=true to create.'
        });
      }

      // Configure Fuse.js for fuzzy matching
      const fuse = new Fuse(products, {
        keys: ['name', 'description'],
        threshold: match_threshold,
        includeScore: true,
        minMatchCharLength: 2
      });

      // Perform fuzzy search
      const results = fuse.search(query);

      if (results.length === 0) {
        // No matches found
        if (auto_create) {
          return await this.createProductFromQuery(query, create_params);
        }
        return this.createSuccess({
          found: false,
          matches: [],
          action: 'not_found',
          message: `No products matching "${query}". Set auto_create=true to create.`
        });
      }

      // Get best match (lowest score = best match)
      const bestMatch = results[0];
      if (!bestMatch) {
        throw new Error('Unexpected: results array has length but first element is undefined');
      }
      const confidence = 1 - (bestMatch.score || 0);

      if (results.length === 1) {
        // Single clear match
        return this.createSuccess({
          found: true,
          product: bestMatch.item,
          confidence: confidence,
          matches: results.map(r => ({
            product: r.item,
            score: 1 - (r.score || 0)
          })),
          action: 'found',
          message: `Found: ${bestMatch.item.name} (confidence: ${(confidence * 100).toFixed(1)}%)`
        });
      }

      // Multiple matches - return top matches for user to clarify
      return this.createSuccess({
        found: true,
        product: bestMatch.item,  // Return best match as default
        confidence: confidence,
        matches: results.slice(0, 5).map(r => ({
          product: r.item,
          score: 1 - (r.score || 0)
        })),
        action: 'multiple_matches',
        message: `Found ${results.length} matches for "${query}". Best match: ${bestMatch.item.name}`
      });
    });
  };

  private async createProductFromQuery(query: string, create_params: any): Promise<ToolResult> {
    try {
      // Detect product type from query for smart defaults
      const productType = this.detectProductType(query);
      const routing = this.getStockRoutingConfig(productType);

      // Merge defaults with user-provided params
      const productData = {
        name: query,
        active: 1,
        location_id: create_params.location_id || routing.location_id || 6,  // Default: Dry Storage
        qu_id_stock: create_params.qu_id_stock || routing.unit_id || 2,  // Default: Piece
        min_stock_amount: create_params.min_stock_amount || 1,
        product_group_id: create_params.product_group_id || routing.product_group_id || 2,  // Default: Food
        description: create_params.description || '',
        default_best_before_days: create_params.default_best_before_days || 0,
        ...create_params  // Allow any additional fields to override
      };

      const result = await this.apiCall('/objects/products', 'POST', productData);

      return this.createSuccess({
        found: false,
        created: true,
        product: result,
        action: 'created',
        message: `Created new product: ${query} (ID: ${result.id})`
      });
    } catch (error: any) {
      throw new Error(`Failed to create product "${query}": ${error.message}`);
    }
  }

  private detectProductType(productName: string): string {
    const name = productName.toLowerCase();

    // Medication keywords
    if (/medication|pill|tablet|capsule|vitamin|supplement|prescription|med|rx|otc/i.test(name)) {
      return 'medication';
    }

    // Prescription keywords
    if (/prescription|rx|prescribed/i.test(name)) {
      return 'prescription';
    }

    // Frozen keywords
    if (/frozen|freezer|ice cream/i.test(name)) {
      return 'frozen_consumption';
    }

    // Fresh produce keywords
    if (/milk|cheese|yogurt|butter|eggs|cream|fresh|refrigerate|dairy/i.test(name)) {
      return 'refrigerated';
    }

    // Prepared meals keywords
    if (/meal|dinner|lunch|breakfast|prepared/i.test(name)) {
      return 'prepared_meals';
    }

    // Prepared components keywords
    if (/stock|sauce|base|broth/i.test(name)) {
      return 'prepared_components';
    }

    // Raw proteins
    if (/chicken|beef|pork|fish|meat|protein/i.test(name)) {
      return 'raw_proteins';
    }

    // Produce
    if (/vegetable|fruit|produce|lettuce|tomato|apple|banana/i.test(name)) {
      return 'produce';
    }

    // Default to generic food
    return 'default';
  }

  private getStockRoutingConfig(productType: string): any {
    // This mirrors the YAML configuration structure
    const routing: Record<string, any> = {
      medication: { location_id: 12, unit_id: 4, product_group_id: 1 },
      prescription: { location_id: 12, unit_id: 4, product_group_id: 3 },
      frozen_consumption: { location_id: 3 },
      refrigerated: { location_id: 2 },
      prepared_meals: { location_id: 3, unit_id: 21, product_group_id: 4 },
      prepared_components: { location_id: 3, unit_id: 7, product_group_id: 5 },
      raw_proteins: { location_id: 3, unit_id: 16, product_group_id: 6 },
      produce: { location_id: 2, product_group_id: 7 },
      default: { location_id: 6, unit_id: 2, product_group_id: 2 }
    };

    return routing[productType] || routing.default;
  }

  /**
   * Parse relative date string (e.g., "+7 days", "+2 weeks", "+1 month")
   * Returns ISO date string
   * Throws error if invalid format
   */
  private parseRelativeDate(dateStr: string): string {
    if (!dateStr || typeof dateStr !== 'string') {
      throw new Error('Invalid date string: must be a non-empty string');
    }

    // If already ISO format (YYYY-MM-DD), return as-is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return dateStr;
    }

    // Parse relative format: +N days|weeks|months|years
    const match = dateStr.match(/^\+(\d+)\s*(day|week|month|year)s?$/i);
    if (!match || !match[1] || !match[2]) {
      throw new Error(
        `Invalid date format: "${dateStr}". Expected ISO (YYYY-MM-DD) or relative (+N days|weeks|months|years)`
      );
    }

    const amount = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();
    const now = new Date();

    switch (unit) {
      case 'day':
        now.setDate(now.getDate() + amount);
        break;
      case 'week':
        now.setDate(now.getDate() + (amount * 7));
        break;
      case 'month':
        now.setMonth(now.getMonth() + amount);
        break;
      case 'year':
        now.setFullYear(now.getFullYear() + amount);
        break;
      default:
        throw new Error(`Unsupported date unit: ${unit}`);
    }

    // Return ISO format (YYYY-MM-DD)
    const isoDate = now.toISOString().split('T')[0];
    if (!isoDate) {
      throw new Error('Failed to format date as ISO string');
    }
    return isoDate;
  }

  /**
   * Resolve location name to location ID using fuzzy matching
   * Returns location ID or throws error if not found
   */
  private async resolveLocationName(locationName: string): Promise<number> {
    // If already a number, return it
    const parsed = parseInt(locationName, 10);
    if (!isNaN(parsed)) {
      return parsed;
    }

    // Fetch all locations
    const locations = await this.apiCall('/objects/locations');
    if (!Array.isArray(locations) || locations.length === 0) {
      throw new Error('No locations found in system');
    }

    // Configure Fuse.js for fuzzy matching on location names
    const fuse = new Fuse(locations, {
      keys: ['name', 'description'],
      threshold: 0.4, // More strict for locations to avoid wrong matches
      includeScore: true,
      minMatchCharLength: 2
    });

    const results = fuse.search(locationName);
    if (results.length === 0) {
      throw new Error(
        `Location "${locationName}" not found. Please check the name or use location ID.`
      );
    }

    const bestMatch = results[0];
    if (!bestMatch || !bestMatch.item || !bestMatch.item.id) {
      throw new Error('Invalid location data');
    }

    const confidence = 1 - (bestMatch.score || 0);

    // Require high confidence for location matches
    if (confidence < 0.7) {
      throw new Error(
        `Ambiguous location name "${locationName}". Best match: "${bestMatch.item.name}" (${(confidence * 100).toFixed(0)}% confidence). Please be more specific or use location ID.`
      );
    }

    return bestMatch.item.id;
  }

  /**
   * Find source location with most stock for a product
   * Returns location ID or undefined if no stock found
   */
  private async findSourceLocationWithMostStock(productId: number): Promise<number | undefined> {
    // Get all stock entries for this product
    const stock = await this.apiCall('/stock');
    if (!Array.isArray(stock)) {
      return undefined;
    }

    // Filter to this product and group by location
    const stockByLocation: Record<number, number> = {};
    for (const entry of stock) {
      if (entry.product_id === productId) {
        const locId = entry.location_id || 0;
        stockByLocation[locId] = (stockByLocation[locId] || 0) + parseFloat(entry.amount || 0);
      }
    }

    // Find location with most stock
    let maxStock = 0;
    let maxLocationId: number | undefined = undefined;

    for (const [locIdStr, amount] of Object.entries(stockByLocation)) {
      if (amount > maxStock) {
        maxStock = amount;
        maxLocationId = parseInt(locIdStr, 10);
      }
    }

    return maxLocationId;
  }

  public smartTransferStock: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const {
        product_name,
        amount = 1,
        to_location,
        from_location,
        note,
        auto_create = false,
        match_threshold = 0.6
      } = args || {};

      // Validate required parameters
      this.validateRequired({ product_name, to_location }, ['product_name', 'to_location']);

      // Step 1: Find product using smart_find
      const findResult = await this.smartFindProduct({
        query: product_name,
        auto_create,
        match_threshold
      });

      // Check if smart_find returned an error
      if (findResult.isError) {
        return findResult;
      }

      // Extract the actual data from the ToolResult
      if (!findResult.content || !findResult.content[1]) {
        return this.createError('Invalid response from smart_find', {});
      }
      const findData: any = JSON.parse(findResult.content[1].text);

      if (!findData.found && !findData.created) {
        return this.createError(
          'Product not found and auto_create is disabled',
          { message: findData.message, action: findData.action }
        );
      }

      const product = findData.product;
      if (!product || !product.id) {
        return this.createError('Invalid product data returned from smart_find', findData);
      }

      // Step 2: Resolve destination location (to_location)
      const toLocationId = await this.resolveLocationName(to_location);

      // Step 3: Resolve or auto-detect source location (from_location)
      let fromLocationId: number;

      if (from_location) {
        // User specified source location
        fromLocationId = await this.resolveLocationName(from_location);
      } else {
        // Auto-detect: find location with most stock
        const detectedLocation = await this.findSourceLocationWithMostStock(product.id);
        if (!detectedLocation) {
          return this.createError(
            'No stock found for auto-detection',
            {
              product: product.name,
              suggestion: 'Please specify from_location explicitly or add stock first'
            }
          );
        }
        fromLocationId = detectedLocation;
      }

      // Step 4: Validate that source and destination are different
      if (fromLocationId === toLocationId) {
        return this.createError(
          'Source and destination locations are the same',
          {
            location_id: fromLocationId,
            message: 'Cannot transfer to the same location'
          }
        );
      }

      // Step 5: Transfer stock via Grocy API
      const body: any = {
        amount,
        location_id_from: fromLocationId,
        location_id_to: toLocationId
      };
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${product.id}/transfer`, 'POST', body);

      // Step 6: Return comprehensive result
      return this.createSuccess({
        action: 'transferred',
        product: {
          id: product.id,
          name: product.name
        },
        transfer: {
          amount,
          from_location_id: fromLocationId,
          to_location_id: toLocationId,
          auto_detected_source: !from_location
        },
        grocy_response: result,
        message: `Transferred ${amount} ${product.name} from location ${fromLocationId} to location ${toLocationId}`
      });
    });
  };

  /**
   * Get consumption location preference order based on product type
   * Returns array of location IDs in preference order
   */
  private getConsumptionLocationPreference(productType: string): number[] {
    // Default preference order
    const defaultPrefs: number[] = [2, 7, 6]; // Kitchen Fridge → Pantry → Dry Storage

    const preferences: Record<string, number[]> = {
      medication: [15, 9, 10, 8, 12],    // Bathroom → Bags → Storage → Backstock
      prescription: [15, 9, 10, 8, 12],  // Same as medication
      food: [2, 7, 3, 6],                // Fridge → Pantry → Freezer → Dry Storage
      frozen: [3, 14, 4, 5],             // Kitchen Freezer → Studio → Bulk storage
      frozen_consumption: [3, 14, 4, 5], // Same as frozen
      prepared_meals: [3, 14, 4, 5],     // Frozen category
      prepared_components: [3, 14, 4, 5], // Frozen category
      raw_proteins: [3, 14, 4, 5],       // Frozen category
      refrigerated: [2, 7, 6],           // Fridge → Pantry → Dry Storage
      produce: [2, 7, 6],                // Same as refrigerated
      default: defaultPrefs
    };

    return preferences[productType] || defaultPrefs;
  }

  /**
   * Find location with stock from preference list
   * Returns location ID or undefined if no stock in preferred locations
   */
  private async findPreferredLocationWithStock(
    productId: number,
    preferredLocations: number[]
  ): Promise<number | undefined> {
    // Get all stock entries for this product
    const stock = await this.apiCall('/stock');
    if (!Array.isArray(stock)) {
      return undefined;
    }

    // Build map of location ID → total stock amount
    const stockByLocation: Record<number, number> = {};
    for (const entry of stock) {
      if (entry.product_id === productId) {
        const locId = entry.location_id || 0;
        stockByLocation[locId] = (stockByLocation[locId] || 0) + parseFloat(entry.amount || 0);
      }
    }

    // Find first preferred location with stock
    for (const locId of preferredLocations) {
      if (stockByLocation[locId] && stockByLocation[locId] > 0) {
        return locId;
      }
    }

    return undefined;
  }

  public smartConsumeStock: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const {
        product_name,
        amount = 1,
        spoiled = false,
        location,
        note,
        auto_create = false,
        match_threshold = 0.6
      } = args || {};

      // Validate required parameters
      this.validateRequired({ product_name }, ['product_name']);

      // Step 1: Find product using smart_find
      const findResult = await this.smartFindProduct({
        query: product_name,
        auto_create,
        match_threshold
      });

      // Check if smart_find returned an error
      if (findResult.isError) {
        return findResult;
      }

      // Extract the actual data from the ToolResult
      if (!findResult.content || !findResult.content[1]) {
        return this.createError('Invalid response from smart_find', {});
      }
      const findData: any = JSON.parse(findResult.content[1].text);

      if (!findData.found && !findData.created) {
        return this.createError(
          'Product not found and auto_create is disabled',
          { message: findData.message, action: findData.action }
        );
      }

      const product = findData.product;
      if (!product || !product.id) {
        return this.createError('Invalid product data returned from smart_find', findData);
      }

      // Step 2: Determine consumption location
      let consumeLocationId: number | undefined;

      if (location) {
        // User specified explicit location
        consumeLocationId = await this.resolveLocationName(location);
      } else {
        // Use consumption preference based on product type
        const productType = this.detectProductType(product.name);
        const preferredLocations = this.getConsumptionLocationPreference(productType);

        // Find first preferred location with stock
        consumeLocationId = await this.findPreferredLocationWithStock(
          product.id,
          preferredLocations
        );

        if (!consumeLocationId) {
          return this.createError(
            'No stock found in preferred consumption locations',
            {
              product: product.name,
              product_type: productType,
              preferred_locations: preferredLocations,
              suggestion: 'Please specify location explicitly or check stock availability'
            }
          );
        }
      }

      // Step 3: Get current stock before consumption for reporting
      const stockBefore = await this.apiCall('/stock');
      let totalStockBefore = 0;
      if (Array.isArray(stockBefore)) {
        for (const entry of stockBefore) {
          if (entry.product_id === product.id) {
            totalStockBefore += parseFloat(entry.amount || 0);
          }
        }
      }

      // Step 4: Consume stock via Grocy API
      const body: any = {
        amount,
        transaction_type: spoiled ? 'inventory-correction' : 'consume'
      };
      if (consumeLocationId) body.location_id = consumeLocationId;
      if (note) body.note = note;
      if (spoiled) body.spoiled = true;

      const result = await this.apiCall(`/stock/products/${product.id}/consume`, 'POST', body);

      // Step 5: Calculate remaining stock
      const stockRemaining = Math.max(0, totalStockBefore - amount);

      // Step 6: Return comprehensive result
      return this.createSuccess({
        action: spoiled ? 'spoiled' : 'consumed',
        product: {
          id: product.id,
          name: product.name
        },
        consumption: {
          amount,
          location_id: consumeLocationId,
          spoiled,
          auto_detected_location: !location
        },
        stock: {
          before: totalStockBefore,
          consumed: amount,
          remaining: stockRemaining
        },
        grocy_response: result,
        message: `${spoiled ? 'Marked as spoiled' : 'Consumed'} ${amount} ${product.name} from location ${consumeLocationId}. ${stockRemaining} remaining in stock.`
      });
    });
  };

  public smartAddStock: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const {
        product_name,
        amount = 1,
        best_before_date,
        price,
        location_id,
        note,
        auto_create = true,
        match_threshold = 0.6
      } = args || {};

      // Validate required parameters
      this.validateRequired({ product_name }, ['product_name']);

      // Step 1: Find or create product using smart_find
      const findResult = await this.smartFindProduct({
        query: product_name,
        auto_create,
        match_threshold
      });

      // Check if smart_find returned an error
      if (findResult.isError) {
        return findResult;
      }

      // Extract the actual data from the ToolResult
      if (!findResult.content || !findResult.content[1]) {
        return this.createError('Invalid response from smart_find', {});
      }
      const findData: any = JSON.parse(findResult.content[1].text);

      if (!findData.found && !findData.created) {
        return this.createError(
          'Product not found and auto_create is disabled',
          { message: findData.message, action: findData.action }
        );
      }

      const product = findData.product;
      if (!product || !product.id) {
        return this.createError('Invalid product data returned from smart_find', findData);
      }

      // Step 2: Determine location (explicit > product default > smart routing)
      let targetLocationId = location_id;
      if (!targetLocationId && product.location_id) {
        targetLocationId = product.location_id;
      }
      if (!targetLocationId) {
        // Fallback to default location from config (Dry Storage)
        targetLocationId = 6;
      }

      // Step 3: Calculate best-before date
      let bestBeforeDateFinal: string | undefined;

      if (best_before_date) {
        // Parse explicit date (supports relative like "+7 days")
        // parseRelativeDate now throws on invalid format, caught by executeToolHandler
        bestBeforeDateFinal = this.parseRelativeDate(best_before_date);
      } else if (product.default_best_before_days && product.default_best_before_days > 0) {
        // Use product's default best-before days
        const now = new Date();
        now.setDate(now.getDate() + product.default_best_before_days);
        bestBeforeDateFinal = now.toISOString().split('T')[0];
      }

      // Step 4: Add stock via Grocy API
      const body: any = { amount };
      if (bestBeforeDateFinal) body.best_before_date = bestBeforeDateFinal;
      if (price !== undefined) body.price = price;
      if (targetLocationId) body.location_id = targetLocationId;
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${product.id}/add`, 'POST', body);

      // Step 5: Return comprehensive result
      return this.createSuccess({
        action: findData.created ? 'created_and_added' : 'found_and_added',
        product: {
          id: product.id,
          name: product.name,
          created: findData.created || false
        },
        stock_added: {
          amount,
          location_id: targetLocationId,
          best_before_date: bestBeforeDateFinal,
          price
        },
        grocy_response: result,
        message: `${findData.created ? 'Created product and added' : 'Added'} ${amount} ${product.name} to stock`
      });
    });
  };

  public getProducts: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { fields } = args || {};
      
      // Validate required parameters
      this.validateRequired({ fields }, ['fields']);
      const fieldList = this.parseArrayParam(fields, 'fields');

      // Fetch products
      const products = await this.apiCall('/objects/products');

      if (!Array.isArray(products)) {
        return this.createSuccess([]);
      }

      // Filter to only include requested fields
      const filteredProducts = this.filterFields(products, fieldList);
      return this.createSuccess(filteredProducts);
    });
  };

  public getProductGroups: ToolHandler = async (): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const data = await this.apiCall('/objects/product_groups');
      return this.createSuccess(data);
    });
  };

  public getPriceHistory: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId } = args || {};
      this.validateRequired({ productId }, ['productId']);
      
      const data = await this.apiCall(`/stock/products/${productId}/price-history`);
      return this.createSuccess(data);
    });
  };

  // ==================== STOCK QUERIES ====================

  public getAllStock: ToolHandler = async (): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const data = await this.apiCall('/stock');
      return this.createSuccess(data);
    });
  };

  public getStockByProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId } = args || {};
      this.validateRequired({ productId }, ['productId']);

      const stockEntries = await this.apiCall(`/stock/products/${productId}/entries`);

      // Define essential fields for stock entries
      const entryFields = [
        'id', 'amount', 'best_before_date', 'purchased_date', 
        'stock_id', 'note', 'location_id'
      ];
      
      // Filter entries to only include essential fields
      const filteredEntries = Array.isArray(stockEntries) 
        ? this.filterFields(stockEntries, entryFields)
        : [];

      return this.createSuccess(filteredEntries);
    });
  };

  public getStockVolatile: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const queryParams = args?.includeDetails ? { include_details: 'true' } : {};
      const data = await this.apiCall('/stock/volatile', 'GET', undefined, { queryParams });
      return this.createSuccess(data);
    });
  };

  public getStockByLocation: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { locationId } = args || {};
      this.validateRequired({ locationId }, ['locationId']);
      
      const data = await this.apiCall(`stock`, 'GET', undefined, {
        queryParams: { 'query[]': `location_id=${locationId}` }
      });
      return this.createSuccess(data);
    });
  };

  // ==================== STOCK TRANSACTIONS ====================

  public purchaseProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId, amount, bestBeforeDate, price, locationId, note } = args || {};
      this.validateRequired({ productId, amount }, ['productId', 'amount']);

      const body: any = { amount };
      if (bestBeforeDate) body.best_before_date = bestBeforeDate;
      if (price !== undefined) body.price = price;
      if (locationId) body.location_id = locationId;
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${productId}/add`, 'POST', body);
      return this.createSuccess(result, 'Product purchased successfully');
    });
  };

  public consumeProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId, amount, spoiled = false, locationId, note } = args || {};
      this.validateRequired({ productId, amount }, ['productId', 'amount']);

      const body: any = { 
        amount,
        transaction_type: spoiled ? 'inventory-correction' : 'consume'
      };
      if (locationId) body.location_id = locationId;
      if (note) body.note = note;
      if (spoiled) body.spoiled = true;

      const result = await this.apiCall(`/stock/products/${productId}/consume`, 'POST', body);
      return this.createSuccess(result, 'Product consumed successfully');
    });
  };

  public transferProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId, amount, fromLocationId, toLocationId, note } = args || {};
      this.validateRequired(
        { productId, amount, fromLocationId, toLocationId }, 
        ['productId', 'amount', 'fromLocationId', 'toLocationId']
      );

      const body: any = {
        amount,
        location_id_from: fromLocationId,
        location_id_to: toLocationId
      };
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${productId}/transfer`, 'POST', body);
      return this.createSuccess(result, 'Product transferred successfully');
    });
  };

  public inventoryProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId, newAmount, bestBeforeDate, locationId, note } = args || {};
      this.validateRequired({ productId, newAmount }, ['productId', 'newAmount']);

      const body: any = { new_amount: newAmount };
      if (bestBeforeDate) body.best_before_date = bestBeforeDate;
      if (locationId) body.location_id = locationId;
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${productId}/inventory`, 'POST', body);
      return this.createSuccess(result, 'Product inventory updated successfully');
    });
  };

  public openProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId, amount = 1, note } = args || {};
      this.validateRequired({ productId }, ['productId']);

      const body: any = { amount };
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${productId}/open`, 'POST', body);
      return this.createSuccess(result, 'Product opened successfully');
    });
  };

  public lookupProduct: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productName } = args || {};
      this.validateRequired({ productName }, ['productName']);

      const [productsResponse, locationsResponse, quantityUnitsResponse] = await Promise.all([
        this.apiCall('/objects/products'),
        this.apiCall('/objects/locations'),
        this.apiCall('/objects/quantity_units')
      ]);

      const products = Array.isArray(productsResponse) ? productsResponse : [];
      const locations = Array.isArray(locationsResponse) ? locationsResponse : [];
      const quantityUnits = Array.isArray(quantityUnitsResponse) ? quantityUnitsResponse : [];

      const fuseOptions = {
        keys: [
          { name: 'name', weight: 1.0 },
          { name: 'description', weight: 0.3 }
        ],
        threshold: 0.6,
        distance: 100,
        minMatchCharLength: 1,
        ignoreLocation: true,
        includeScore: true,
        includeMatches: true,
        useExtendedSearch: false,
        isCaseSensitive: false,
        shouldSort: true,
        findAllMatches: false
      };

      const fuse = new Fuse(products, fuseOptions);
      const fuseResults = fuse.search(productName);

      let productMatches = fuseResults.map((result: any) => ({
        ...result.item,
        matchScore: Math.round((1 - result.score) * 100),
        fuseScore: result.score,
        matches: result.matches
      }));

      if (productMatches.length === 0) {
        const permissiveFuse = new Fuse(products, {
          ...fuseOptions,
          threshold: 0.8,
          distance: 200
        });
        const permissiveResults = permissiveFuse.search(productName);
        productMatches = permissiveResults.map((result: any) => ({
          ...result.item,
          matchScore: Math.round((1 - result.score) * 100),
          fuseScore: result.score,
          matches: result.matches,
          isPermissiveMatch: true
        }));
      }

      productMatches = productMatches.slice(0, 5);

      if (productMatches.length === 0) {
        return this.createError(`No products found matching "${productName}"`, {
          suggestion: 'Try a different product name or check the spelling',
          availableProducts: products.slice(0, 10).map((p: any) => p.name)
        });
      }

      const enrichedMatches = await Promise.all(productMatches.map(async (product: any) => {
        let productEntries: any[] = [];
        try {
          productEntries = await this.apiCall(`/stock/products/${product.id}/entries`);
          productEntries = Array.isArray(productEntries) ? productEntries : [];
        } catch {
          productEntries = [];
        }

        const stockEntries = productEntries.map((stockItem: any) => {
          return {
            amount: stockItem.amount,
            bestBeforeDate: stockItem.best_before_date,
            stockId: stockItem.id,
            locationId: parseInt(stockItem.location_id)
          };
        });

        stockEntries.sort((a: any, b: any) => {
          if (!a.bestBeforeDate && !b.bestBeforeDate) return 0;
          if (!a.bestBeforeDate) return 1;
          if (!b.bestBeforeDate) return -1;
          return new Date(a.bestBeforeDate).getTime() - new Date(b.bestBeforeDate).getTime();
        });

        const unit = quantityUnits.find((u: any) => u.id == product.qu_id_stock);
        const unitInfo = unit 
          ? { id: unit.id, name: unit.name }
          : { id: null, name: 'pieces' };

        const hasMultipleLocations = stockEntries.length > 1 && 
          new Set(stockEntries.map((entry: any) => entry.locationId)).size > 1;

        const locationInstructions = hasMultipleLocations 
          ? 'IMPORTANT: This product has stock in multiple locations. Make sure the user requested a specific location or confirm the locationId before performing any operations.'
          : undefined;

        return {
          productId: product.id,
          productName: product.name,
          stockEntries: stockEntries,
          totalStockAmount: productEntries.reduce((sum: number, s: any) => sum + parseFloat(s.amount || 0), 0),
          unit: unitInfo,
          locationInstructions
        };
      }));

      return this.createSuccess({
        message: `Found ${enrichedMatches.length} product matches for "${productName}" (ordered from most likely to least likely match)`,
        productMatches: enrichedMatches,
        allAvailableLocations: locations.map((l: any) => ({ id: l.id, name: l.name })),
        instructions: 'Review the matches above. Use the exact productId and locationId from this data for any product operations (inventory_stock_entry_consume, inventory_stock_entry_transfer, inventory_transactions_purchase, inventory_transactions_adjust, etc.).'
      });
    });
  };

  public printProductLabel: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { productId } = args || {};
      this.validateRequired({ productId }, ['productId']);

      const result = await this.apiCall(`/stock/products/${productId}/printlabel`);
      return this.createSuccess(result, 'Product label printed successfully');
    });
  };

  public printStockEntryLabel: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { stockId, productId } = args || {};
      this.validateRequired({ stockId, productId }, ['stockId', 'productId']);

      const stockEntryResponse = await this.apiCall(`/stock/entry/${stockId}`);
      if (!stockEntryResponse || !stockEntryResponse.product_id) {
        throw new Error(`Could not resolve product ID from stock entry ${stockId}`);
      }

      if (stockEntryResponse.product_id !== productId) {
        throw new Error(`Product ID mismatch: stock entry ${stockId} belongs to product ${stockEntryResponse.product_id}, but ${productId} was provided`);
      }

      const result = await this.apiCall(`/stock/entry/${stockId}/printlabel`);
      return this.createSuccess(result, 'Stock entry label printed successfully');
    });
  };

  // ==================== GRANULAR STOCK ENTRY OPERATIONS ====================

  public async splitStockEntry(
    originalEntry: any,
    stockAmounts: number[],
    getUnitForm: (amount: number) => string
  ): Promise<{ stockId: any; amount: number; type: string; unit: string }[]> {
    const splitEntries: { stockId: any; amount: number; type: string; unit: string }[] = [];

    if (stockAmounts.length === 1) {
      const amount = stockAmounts[0];
      if (typeof amount !== 'number' || amount <= 0) {
        throw new Error(`Invalid amount: ${amount}`);
      }
      const note = `${originalEntry.note || ''} - ${originalEntry.id} - 1`;
      await this.apiCall(`/stock/entry/${originalEntry.id}`, 'PUT', {
        amount: amount,
        open: false,
        note: note,
        best_before_date: originalEntry.best_before_date,
        purchased_date: originalEntry.purchased_date,
        location_id: originalEntry.location_id
      });
      splitEntries.push({
        stockId: originalEntry.id,
        amount: amount,
        type: 'updated',
        unit: getUnitForm(amount)
      });
    } else {
      for (let i = 0; i < stockAmounts.length; i++) {
        const amount = stockAmounts[i];
        if (typeof amount !== 'number' || amount <= 0) {
          throw new Error(`Invalid amount at index ${i}: ${amount}`);
        }
        const note = `${originalEntry.note || ''} - ${originalEntry.id} - ${i + 1}`;

        if (i === 0) {
          await this.apiCall(`/stock/entry/${originalEntry.id}`, 'PUT', {
            amount: amount,
            open: false,
            note: note,
            best_before_date: originalEntry.best_before_date,
            purchased_date: originalEntry.purchased_date,
            location_id: originalEntry.location_id
          });
          splitEntries.push({
            stockId: originalEntry.id,
            amount,
            type: 'updated',
            unit: getUnitForm(amount)
          });
        } else {
          const createResponse = await this.apiCall(`/stock/products/${originalEntry.product_id}/add`, 'POST', {
            amount,
            best_before_date: originalEntry.best_before_date,
            purchased_date: originalEntry.purchased_date,
            transaction_type: 'purchase',
            location_id: originalEntry.location_id,
            note: note
          });

          const stockId = createResponse[0].stock_id || createResponse[0].id;
          const stockResponse = await this.apiCall('/objects/stock');
          const stockEntries = Array.isArray(stockResponse) ? stockResponse : [];

          const actualStockEntry = stockEntries.find((entry: any) =>
            entry.product_id === originalEntry.product_id &&
            entry.stock_id === stockId
          );

          if (!actualStockEntry) {
            throw new Error(`Could not find created stock entry with product_id ${originalEntry.product_id} and stock_id ${stockId}`);
          }

          splitEntries.push({
            stockId: actualStockEntry.id,
            amount,
            type: 'created',
            unit: getUnitForm(amount)
          });
        }
      }
    }

    return splitEntries;
  }

  public consumeStockEntry: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { stockId, productId, amount, spoiled = false, note } = args || {};
      this.validateRequired({ stockId, productId, amount }, ['stockId', 'productId', 'amount']);

      const stockEntryResponse = await this.apiCall(`/stock/entry/${stockId}`);
      if (!stockEntryResponse || !stockEntryResponse.product_id) {
        throw new Error(`Could not resolve product ID from stock entry ${stockId}`);
      }

      if (stockEntryResponse.product_id !== productId) {
        throw new Error(`Product ID mismatch: stock entry ${stockId} belongs to product ${stockEntryResponse.product_id}, but ${productId} was provided`);
      }

      const body: any = {
        amount,
        spoiled,
        stock_entry_id: stockEntryResponse.stock_id,
        location_id: stockEntryResponse.location_id
      };

      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${stockEntryResponse.product_id}/consume`, 'POST', body);
      return this.createSuccess(result, 'Stock entry consumed successfully');
    });
  };

  public transferStockEntry: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { stockId, productId, amount, locationIdTo, note } = args || {};
      this.validateRequired({ stockId, productId, amount, locationIdTo }, ['stockId', 'productId', 'amount', 'locationIdTo']);

      const stockEntryResponse = await this.apiCall(`/stock/entry/${stockId}`);
      if (!stockEntryResponse || !stockEntryResponse.product_id) {
        throw new Error(`Could not resolve product ID from stock entry ${stockId}`);
      }

      if (stockEntryResponse.product_id !== productId) {
        throw new Error(`Product ID mismatch: stock entry ${stockId} belongs to product ${stockEntryResponse.product_id}, but ${productId} was provided`);
      }

      const body: any = {
        amount,
        location_id_from: stockEntryResponse.location_id,
        location_id_to: locationIdTo,
        transaction_type: 'transfer',
        stock_entry_id: stockEntryResponse.stock_id
      };

      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${stockEntryResponse.product_id}/transfer`, 'POST', body);
      return this.createSuccess(result, 'Stock entry transferred successfully');
    });
  };

  public openStockEntry: ToolHandler = async (args: any): Promise<ToolResult> => {
    return this.executeToolHandler(async () => {
      const { stockId, productId, amount, note } = args || {};
      this.validateRequired({ stockId, productId, amount }, ['stockId', 'productId', 'amount']);

      const stockEntryResponse = await this.apiCall(`/stock/entry/${stockId}`);
      if (!stockEntryResponse || !stockEntryResponse.product_id) {
        throw new Error(`Could not resolve product ID from stock entry ${stockId}`);
      }

      if (stockEntryResponse.product_id !== productId) {
        throw new Error(`Product ID mismatch: stock entry ${stockId} belongs to product ${stockEntryResponse.product_id}, but ${productId} was provided`);
      }

      const body: any = {
        amount,
        stock_entry_id: stockEntryResponse.stock_id,
        location_id: stockEntryResponse.location_id
      };
      if (note) body.note = note;

      const result = await this.apiCall(`/stock/products/${stockEntryResponse.product_id}/open`, 'POST', body);
      return this.createSuccess(result, 'Stock entry opened successfully');
    });
  };
}