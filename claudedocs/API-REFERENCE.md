# MCP-Grocy API Reference

Complete API reference for all 44 MCP tools with cross-references, parameter details, and usage patterns.

## Quick Navigation

- [Tool Categories Overview](#tool-categories-overview)
- [Inventory Tools](#inventory-tools) (14 tools)
- [Recipe Tools](#recipe-tools) (13 tools)
- [Shopping Tools](#shopping-tools) (5 tools)
- [Household Tools](#household-tools) (8 tools)
- [System Tools](#system-tools) (5 tools)
- [Common Patterns](#common-patterns)
- [Error Handling](#error-handling)

---

## Tool Categories Overview

| Category | Count | Purpose | Key Cross-References |
|----------|-------|---------|---------------------|
| **Inventory** | 14 | Product and stock management | → System (locations, units) |
| **Recipes** | 13 | Recipe and meal planning | → Inventory (products), Shopping (lists) |
| **Shopping** | 5 | Shopping list management | → Inventory (products) |
| **Household** | 8 | Chores, tasks, batteries, equipment | → System (users) |
| **System** | 5 | System utilities and development | → All categories (reference data) |

**Total**: 44 tools

---

## Inventory Tools

### Product Management

#### `inventory_products_get`

Get products with customizable field selection.

**Parameters**:
```json
{
  "fields": ["id", "name", "description", ...]
}
```

**Available Fields**:
- **Basic**: `id`, `name`, `description`, `active`
- **Location**: `location_id`, `shopping_location_id`
- **Units**: `qu_id_purchase`, `qu_id_stock`, `qu_factor_purchase_to_stock`
- **Stock Control**: `min_stock_amount`, `no_own_stock`, `quick_consume_amount`
- **Best Before**: `default_best_before_days`, `default_best_before_days_after_open`, `default_best_before_days_after_freezing`, `default_best_before_days_after_thawing`
- **Nutrition**: `calories_per_stock_unit`, `energy_per_stock_unit`, `calories_per_unit_factor`
- **Display**: `picture_file_name`, `hide_on_stock_overview`, `default_stock_label_type`, `allow_label_per_unit`
- **Advanced**: `product_group_id`, `parent_product_id`, `cumulate_min_stock_amount_of_sub_products`, `should_not_be_frozen`, `treat_opened_as_out_of_stock`

**Field Selection Strategies**:
```json
// Minimal lookup
{"fields": ["id", "name"]}

// Product details
{"fields": ["id", "name", "description", "active", "location_id"]}

// Stock planning
{"fields": ["id", "name", "min_stock_amount", "qu_id_stock", "location_id"]}

// Full product info
{"fields": ["id", "name", "description", "active", "location_id", "min_stock_amount", "qu_id_stock", "qu_id_purchase"]}
```

**Cross-References**:
- Location IDs → Use `system_locations_get`
- Shopping location IDs → Use `shopping_locations_get`
- Quantity unit IDs → Use `system_units_get`
- Product group IDs → Use `inventory_products_get_groups`

**Location**: src/tools/inventory/definitions.ts:6-22

---

#### `inventory_products_get_groups`

Get all product groups for categorization.

**Parameters**: None

**Response**: Array of product groups with `id` and `name`

**Use Cases**:
- Organize products by category
- Filter products by group
- Create product hierarchies

**Location**: src/tools/inventory/definitions.ts:24-31

---

#### `inventory_products_get_price_history`

Get price tracking history for a product.

**Parameters**:
```json
{
  "productId": 123
}
```

**Cross-References**:
- Product ID → Use `inventory_products_get` with `["id", "name"]`

**Use Cases**:
- Price trend analysis
- Budget planning
- Cost optimization

**Location**: src/tools/inventory/definitions.ts:33-45

---

### Stock Management

#### `inventory_stock_get_all`

Get complete stock database with all entries and locations.

**Parameters**: None

**Response**: Full stock database with:
- Stock entry IDs
- Product details
- Location information
- Quantity and best before dates
- Opened status

**Use Cases**:
- Complete inventory audit
- Cross-location stock analysis
- System-wide stock reporting

**Note**: Returns comprehensive data. For product-specific queries, use `inventory_stock_get_by_product` instead.

**Location**: src/tools/inventory/definitions.ts:48-56

---

#### `inventory_stock_get_by_product`

Get filtered stock information for a specific product.

**Parameters**:
```json
{
  "productId": 123
}
```

**Response**: Essential stock information:
- Stock entry IDs
- Quantities
- Best before dates
- Location details
- Opened status

**Cross-References**:
- Product ID → Use `inventory_products_get` with `["id", "name"]`

**Location**: src/tools/inventory/definitions.ts:58-70

---

#### `inventory_stock_get_volatile`

Get products requiring attention (due, overdue, expired, missing).

**Parameters**:
```json
{
  "includeDetails": true  // Optional, default: false
}
```

**Response Categories**:
- **Due Products**: Expiring soon
- **Overdue Products**: Past best before date
- **Expired Products**: Expired items
- **Missing Products**: Below minimum stock

**Use Cases**:
- Stock monitoring dashboard
- Waste prevention
- Reorder alerts
- Expiry management

**Location**: src/tools/inventory/definitions.ts:72-84

---

#### `inventory_stock_get_by_location`

Get stock entries from a specific storage location.

**Parameters**:
```json
{
  "locationId": 1
}
```

**Cross-References**:
- Location ID → Use `system_locations_get`

**Use Cases**:
- Location-specific inventory
- Storage optimization
- Space management

**Location**: src/tools/inventory/definitions.ts:86-98

---

### Stock Transactions

#### `inventory_stock_entry_add`

Add stock to inventory (purchase, receive delivery).

**Parameters**:
```json
{
  "productId": 123,
  "amount": 5.5,
  "bestBeforeDate": "2025-12-31",  // Optional
  "price": 12.99,                   // Optional
  "locationId": 1,                  // Optional, defaults to product's default location
  "shoppingLocationId": 2,          // Optional
  "note": "Weekly grocery delivery" // Optional
}
```

**Validation**:
- Amount must be positive number
- Date format: YYYY-MM-DD
- Location must exist

**Cross-References**:
- Product ID → Use `inventory_products_get`
- Location ID → Use `system_locations_get`
- Shopping location ID → Use `shopping_locations_get`

**Use Cases**:
- Record purchases
- Receive deliveries
- Stock replenishment

**Location**: src/tools/inventory/definitions.ts (Stock Transaction Tools section)

---

#### `inventory_stock_entry_consume`

Consume/remove stock from inventory.

**Parameters**:
```json
{
  "productId": 123,
  "amount": 2,
  "spoiled": false,           // Optional, marks as waste
  "recipeId": 456,            // Optional, link to recipe consumption
  "locationId": 1,            // Optional
  "exactAmount": true,        // Optional, consume exact amount vs any available
  "allowSubproductSubstitution": false  // Optional
}
```

**Consumption Strategies**:
- **FIFO (First-In-First-Out)**: Default, consumes oldest stock first
- **Exact Amount**: Set `exactAmount: true` for precise consumption
- **Spoiled**: Set `spoiled: true` for waste tracking

**Cross-References**:
- Product ID → Use `inventory_products_get`
- Recipe ID → Use `recipes_management_get`
- Location ID → Use `system_locations_get`

**Location**: src/tools/inventory/definitions.ts (Stock Transaction Tools section)

---

#### `inventory_stock_entry_transfer`

Transfer stock between storage locations.

**Parameters**:
```json
{
  "productId": 123,
  "amount": 3,
  "fromLocationId": 1,
  "toLocationId": 2,
  "stockEntryId": 789  // Optional, transfer specific stock entry
}
```

**Transfer Modes**:
- **Product-based**: Specify `productId` and `amount`, transfers oldest stock
- **Entry-based**: Specify `stockEntryId` for specific stock entry transfer

**Cross-References**:
- Product ID → Use `inventory_products_get`
- Location IDs → Use `system_locations_get`
- Stock entry ID → Use `inventory_stock_get_by_product`

**Use Cases**:
- Reorganize storage
- Move to consumption area
- Balance stock across locations

**Location**: src/tools/inventory/definitions.ts (Stock Transaction Tools section)

---

#### `inventory_stock_entry_open`

Mark a stock entry as opened (for tracking opened vs unopened items).

**Parameters**:
```json
{
  "productId": 123,
  "amount": 1,
  "stockEntryId": 789  // Optional
}
```

**Behavior**:
- Updates best before date based on product's `default_best_before_days_after_open`
- Tracks opened status separately from unopened stock

**Cross-References**:
- Product ID → Use `inventory_products_get`
- Stock entry ID → Use `inventory_stock_get_by_product`

**Use Cases**:
- Track opened containers
- Manage perishables after opening
- Monitor freshness

**Location**: src/tools/inventory/definitions.ts (Stock Transaction Tools section)

---

#### `inventory_stock_entry_inventory`

Perform stock taking/inventory count (set absolute stock level).

**Parameters**:
```json
{
  "productId": 123,
  "newAmount": 10,
  "bestBeforeDate": "2025-12-31",  // Optional
  "locationId": 1,                  // Optional
  "note": "Monthly inventory count" // Optional
}
```

**Behavior**:
- Sets absolute stock level (not relative addition/subtraction)
- Adjusts stock to match physical count
- Creates adjustment transaction

**Cross-References**:
- Product ID → Use `inventory_products_get`
- Location ID → Use `system_locations_get`

**Use Cases**:
- Monthly inventory audits
- Correct stock discrepancies
- Physical count reconciliation

**Location**: src/tools/inventory/definitions.ts (Stock Transaction Tools section)

---

### Location Management

#### `inventory_locations_get`

Get all storage locations.

**Parameters**: None

**Response**: Array of locations with `id`, `name`, `description`

**Use Cases**:
- Location reference lookup
- Storage organization
- Cross-reference for stock operations

**Cross-References**:
- Used by: All inventory stock tools requiring `locationId`

**Location**: src/tools/inventory/definitions.ts (Location Management section)

---

#### `inventory_locations_search`

Fuzzy search for locations by name.

**Parameters**:
```json
{
  "query": "fridge",
  "threshold": 0.3  // Optional, 0.0 (exact) to 1.0 (loose)
}
```

**Search Features**:
- Fuzzy matching using Fuse.js
- Case-insensitive
- Partial name matching
- Configurable threshold

**Use Cases**:
- Quick location lookup
- Partial name search
- Similar name discovery

**Location**: src/tools/inventory/definitions.ts (Location Management section)

---

## Recipe Tools

### Recipe Management

#### `recipes_management_get`

Get recipes with customizable field selection.

**Parameters**:
```json
{
  "fields": ["id", "name", "description", ...]
}
```

**Available Fields**:
- **Basic**: `id`, `name`, `description`, `type`
- **Servings**: `base_servings`, `desired_servings`
- **Content**: `ingredients`, `instructions`
- **Settings**: `not_check_shoppinglist`
- **Media**: `picture_file_name`

**Field Selection Strategies**:
```json
// Minimal lookup
{"fields": ["id", "name"]}

// Recipe planning
{"fields": ["id", "name", "description", "base_servings"]}

// Full recipe details
{"fields": ["id", "name", "description", "base_servings", "ingredients", "instructions"]}
```

**Location**: src/tools/recipes/definitions.ts:6-23

---

#### `recipes_management_get_by_id`

Get complete details for a specific recipe.

**Parameters**:
```json
{
  "recipeId": 123
}
```

**Response**: Full recipe details including all fields

**Cross-References**:
- Recipe ID → Use `recipes_management_get` with `["id", "name"]`

**Location**: src/tools/recipes/definitions.ts:25-37

---

#### `recipes_management_create`

Create a new recipe.

**Parameters**:
```json
{
  "name": "Spaghetti Carbonara",
  "description": "Classic Italian pasta dish",
  "baseServings": 4,
  "instructions": "1. Cook pasta\n2. Prepare sauce\n3. Combine"
}
```

**Required**: `name`
**Optional**: `description`, `baseServings` (default: 1), `instructions`

**Note**: Use `recipes_add_ingredients_by_name` to add ingredients after creation.

**Cross-References**:
- After creation → Use `recipes_add_ingredients_by_name` to add ingredients

**Location**: src/tools/recipes/definitions.ts:39-64

---

#### `recipes_management_print_label`

Print a Grocycode label for a recipe.

**Parameters**:
```json
{
  "recipeId": 123
}
```

**Cross-References**:
- Recipe ID → Use `recipes_management_get`

**Use Cases**:
- Recipe binder organization
- QR code recipe access
- Kitchen reference system

**Location**: src/tools/recipes/definitions.ts:66-78

---

### Recipe Fulfillment

#### `recipes_fulfillment_get`

Check if you have ingredients to make a recipe.

**Parameters**:
```json
{
  "recipeId": 123,
  "onlyMissing": false  // Optional, default: false
}
```

**Response**:
- Ingredient availability status
- Sufficient/insufficient quantities
- Missing ingredients (when `onlyMissing: true`)

**Cross-References**:
- Recipe ID → Use `recipes_management_get`
- Missing ingredients → Use `recipes_add_missing_to_shopping_list`

**Use Cases**:
- Pre-cooking check
- Shopping list generation
- Meal planning validation

**Location**: src/tools/recipes/definitions.ts:80-97

---

#### `recipes_fulfillment_get_all`

Get fulfillment overview for all recipes.

**Parameters**:
```json
{
  "onlyFulfilled": false  // Optional, show only recipes you can make
}
```

**Response**: Array of recipes with fulfillment status

**Use Cases**:
- "What can I cook?" queries
- Meal planning dashboard
- Stock-based recipe suggestions

**Location**: src/tools/recipes/definitions.ts:99-111

---

### Meal Planning

#### `recipes_mealplan_get`

Get your meal plan.

**Parameters**:
```json
{
  "startDate": "2025-12-30",  // Optional
  "endDate": "2026-01-05"     // Optional
}
```

**Response**: Meal plan entries with dates, recipes, and servings

**Location**: src/tools/recipes/definitions.ts (Meal Planning section)

---

#### `recipes_mealplan_add`

Add a recipe to your meal plan.

**Parameters**:
```json
{
  "recipeId": 123,
  "date": "2025-12-31",
  "servings": 4,        // Optional, defaults to recipe's base servings
  "note": "Dinner"      // Optional
}
```

**Cross-References**:
- Recipe ID → Use `recipes_management_get`

**Use Cases**:
- Weekly meal planning
- Event planning
- Family meal coordination

**Location**: src/tools/recipes/definitions.ts (Meal Planning section)

---

#### `recipes_mealplan_remove`

Remove a recipe from your meal plan.

**Parameters**:
```json
{
  "mealplanId": 789
}
```

**Cross-References**:
- Meal plan ID → Use `recipes_mealplan_get`

**Location**: src/tools/recipes/definitions.ts (Meal Planning section)

---

### Cooking Operations

#### `recipes_consume_ingredients`

Consume all ingredients for a recipe (mark as cooked).

**Parameters**:
```json
{
  "recipeId": 123,
  "servings": 4  // Optional, defaults to recipe's desired servings
}
```

**Behavior**:
- Consumes stock for all recipe ingredients
- Scales ingredient amounts by servings
- Creates consumption transactions

**Cross-References**:
- Recipe ID → Use `recipes_management_get`
- Stock consumption → Creates `inventory_stock_entry_consume` transactions

**Use Cases**:
- Track actual cooking
- Inventory depletion
- Recipe usage analytics

**Location**: src/tools/recipes/definitions.ts (Cooking Operations section)

---

#### `recipes_add_missing_to_shopping_list`

Add missing recipe ingredients to shopping list.

**Parameters**:
```json
{
  "recipeId": 123,
  "shoppingListId": 1,  // Optional, default: 1
  "excludePartiallyInStock": false  // Optional
}
```

**Behavior**:
- Checks current stock levels
- Calculates missing quantities
- Adds to shopping list

**Cross-References**:
- Recipe ID → Use `recipes_management_get`
- Shopping list → Creates entries via `shopping_list_add_item`

**Use Cases**:
- Pre-cooking shopping
- Meal planning preparation
- Automated shopping list generation

**Location**: src/tools/recipes/definitions.ts (Cooking Operations section)

---

#### `recipes_get_ingredient_matching`

Get product matching suggestions for recipe ingredients.

**Parameters**:
```json
{
  "recipeId": 123
}
```

**Response**: Mapping of ingredients to product suggestions

**Use Cases**:
- Link recipe ingredients to inventory
- Resolve ingredient naming differences
- Product substitution suggestions

**Cross-References**:
- Recipe ID → Use `recipes_management_get`
- Product suggestions → Reference `inventory_products_get`

**Location**: src/tools/recipes/definitions.ts (Cooking Operations section)

---

#### `recipes_add_ingredients_by_name`

Add ingredients to a recipe by product name with automatic matching.

**Parameters**:
```json
{
  "recipeId": 123,
  "ingredients": [
    {
      "productName": "Spaghetti",
      "amount": 400,
      "note": "Or other pasta"
    },
    {
      "productName": "Eggs",
      "amount": 4
    }
  ]
}
```

**Behavior**:
- Fuzzy matches product names to inventory
- Creates ingredient associations
- Handles multiple ingredient additions

**Cross-References**:
- Recipe ID → Use `recipes_management_get`
- Product names → Matched against `inventory_products_get` results

**Use Cases**:
- Quick recipe creation
- Import recipes from external sources
- Natural language ingredient entry

**Location**: src/tools/recipes/definitions.ts (Cooking Operations section)

---

## Shopping Tools

### Shopping List Management

#### `shopping_list_get`

Get your current shopping list.

**Parameters**: None

**Response**: Array of shopping list items with:
- `id` - Shopping list item ID (for removal)
- `product_id` - Product ID
- `amount` - Quantity needed
- `note` - Optional note
- `shopping_list_id` - List ID (most users have only one: ID 1)

**Cross-References**:
- Product details → Use `inventory_products_get` with returned `product_id`
- Item removal → Use `shopping_list_remove_item` with returned `id`

**Location**: src/tools/shopping/definitions.ts:3-10

---

#### `shopping_list_add_item`

Add an item to your shopping list.

**Parameters**:
```json
{
  "productId": 123,
  "amount": 2,
  "shoppingListId": 1,  // Optional, default: 1
  "note": "Get the organic one"  // Optional
}
```

**Validation**:
- Product must exist in inventory
- Amount in product's stock unit
- Most users have single shopping list (ID 1)

**Cross-References**:
- Product ID → Use `inventory_products_get` to find products
- Product unit → Check `qu_id_stock` field from product details
- Shopping list verification → Use `shopping_list_get`

**Use Cases**:
- Manual shopping list creation
- Recipe-based shopping → Use `recipes_add_missing_to_shopping_list`
- Stock replenishment

**Location**: src/tools/shopping/definitions.ts:12-38

---

#### `shopping_list_remove_item`

Remove an item from your shopping list.

**Parameters**:
```json
{
  "shoppingListItemId": 789
}
```

**Cross-References**:
- Shopping list item ID → Use `shopping_list_get` to find item IDs

**Use Cases**:
- Mark as purchased
- Remove unnecessary items
- Clean up shopping list

**Location**: src/tools/shopping/definitions.ts:40-52

---

### Shopping Locations

#### `shopping_locations_get`

Get all shopping locations (stores).

**Parameters**: None

**Response**: Array of shopping locations with `id`, `name`, `description`

**Cross-References**:
- Used by: Products with `shopping_location_id` field
- Related to: `system_locations_get` (storage locations, different from shopping locations)

**Use Cases**:
- Store reference lookup
- Shopping trip planning
- Store-specific product preferences

**Location**: src/tools/shopping/definitions.ts:54-61

---

### Printing

#### `shopping_list_print_thermal`

Print shopping list with thermal printer.

**Parameters**: None

**Behavior**:
- Generates thermal-printer-compatible format
- Includes all items from default shopping list
- Optimized for store visit

**Use Cases**:
- Physical shopping list
- In-store reference
- Offline shopping

**Location**: src/tools/shopping/definitions.ts:63-70

---

## Household Tools

### Chore Management

#### `household_chores_get`

Get all household chores.

**Parameters**: None

**Response**: Array of chores with:
- `id` - Chore ID
- `name` - Chore name
- `period_type` - Frequency type
- `period_days` - Days between executions
- `next_execution_assigned_to_user_id` - Assigned user
- `track_date_only` - Date vs datetime tracking

**Cross-References**:
- User IDs → Use `system_users_get`
- Chore execution → Use `household_chores_execute`

**Location**: src/tools/household/definitions.ts:4-11

---

#### `household_chores_execute`

Track completion of a chore.

**Parameters**:
```json
{
  "choreId": 123,
  "executedBy": 456,  // Optional, user ID
  "trackedTime": "2025-12-30 14:30:00",  // Optional, defaults to now
  "note": "Deep cleaned this time"  // Optional
}
```

**Cross-References**:
- Chore ID → Use `household_chores_get`
- User ID → Use `system_users_get`

**Use Cases**:
- Track chore completion
- Household task management
- Chore rotation tracking

**Location**: src/tools/household/definitions.ts:13-37

---

### Task Management

#### `household_tasks_get`

Get all household tasks.

**Parameters**: None

**Response**: Array of tasks with:
- `id` - Task ID
- `name` - Task name
- `description` - Task details
- `due_date` - Deadline
- `done` - Completion status
- `assigned_to_user_id` - Assigned user

**Cross-References**:
- User IDs → Use `system_users_get`
- Task completion → Use `household_tasks_complete`

**Location**: src/tools/household/definitions.ts:40-48

---

#### `household_tasks_complete`

Mark a task as completed.

**Parameters**:
```json
{
  "taskId": 789,
  "note": "Finished ahead of schedule"  // Optional
}
```

**Cross-References**:
- Task ID → Use `household_tasks_get`

**Use Cases**:
- Task completion tracking
- To-do list management
- Household coordination

**Location**: src/tools/household/definitions.ts:50-66

---

### Battery Management

#### `household_batteries_get`

Get all rechargeable batteries.

**Parameters**: None

**Response**: Array of batteries with:
- `id` - Battery ID
- `name` - Battery name
- `description` - Battery details
- `last_charged` - Last charge date
- `next_estimated_charge_time` - Next charge prediction

**Cross-References**:
- Battery charging → Use `household_batteries_charge`

**Location**: src/tools/household/definitions.ts:69-77

---

#### `household_batteries_charge`

Track battery charging event.

**Parameters**:
```json
{
  "batteryId": 123,
  "trackedTime": "2025-12-30 10:00:00",  // Optional, defaults to now
  "note": "Full charge cycle"  // Optional
}
```

**Cross-References**:
- Battery ID → Use `household_batteries_get`

**Use Cases**:
- Battery maintenance tracking
- Charge cycle monitoring
- Battery lifecycle management

**Location**: src/tools/household/definitions.ts:79-99

---

### Equipment Management

#### `household_equipment_get`

Get all household equipment.

**Parameters**: None

**Response**: Array of equipment with:
- `id` - Equipment ID
- `name` - Equipment name
- `description` - Equipment details
- `instruction_manual_file_name` - Manual reference
- `last_used` - Last usage date

**Cross-References**:
- Equipment usage → Use `household_equipment_log_usage`

**Location**: src/tools/household/definitions.ts (Equipment Management section)

---

#### `household_equipment_log_usage`

Log equipment usage event.

**Parameters**:
```json
{
  "equipmentId": 456,
  "trackedTime": "2025-12-30 16:00:00",  // Optional, defaults to now
  "note": "Regular maintenance performed"  // Optional
}
```

**Cross-References**:
- Equipment ID → Use `household_equipment_get`

**Use Cases**:
- Equipment maintenance tracking
- Usage pattern analysis
- Lifecycle monitoring

**Location**: src/tools/household/definitions.ts (Equipment Management section)

---

## System Tools

### System Information

#### `system_locations_get`

Get all storage locations.

**Parameters**: None

**Response**: Array of storage locations with `id`, `name`, `description`

**Cross-References**:
- Used by: All inventory tools requiring `locationId`
- Different from: `shopping_locations_get` (shopping stores vs storage locations)

**Use Cases**:
- Location reference lookup
- Storage organization
- Cross-reference for inventory operations

**Location**: src/tools/system/definitions.ts:6-13

---

#### `system_units_get`

Get all quantity units.

**Parameters**: None

**Response**: Array of units with:
- `id` - Unit ID
- `name` - Unit name (e.g., "kg", "pieces", "liters")
- `name_plural` - Plural form
- `description` - Unit description

**Cross-References**:
- Used by: Products (`qu_id_purchase`, `qu_id_stock`)
- Related to: Unit conversion factors in products

**Use Cases**:
- Unit reference lookup
- Product configuration
- Quantity calculations

**Location**: src/tools/system/definitions.ts:14-22

---

#### `system_users_get`

Get all Grocy users.

**Parameters**: None

**Response**: Array of users with:
- `id` - User ID
- `username` - Username
- `first_name` - First name
- `last_name` - Last name

**Cross-References**:
- Used by: Household tools (chores, tasks)
- User assignment tracking

**Use Cases**:
- User reference lookup
- Assignment tracking
- Multi-user coordination

**Location**: src/tools/system/definitions.ts:23-31

---

### Developer Utilities

#### `system_dev_call_api`

Direct Grocy API endpoint access.

**Parameters**:
```json
{
  "endpoint": "objects/products",
  "method": "GET",
  "body": {}  // Optional, for POST/PUT
}
```

**Methods**: `GET`, `POST`, `PUT`, `DELETE`

**Use Cases**:
- Custom API operations
- Advanced integrations
- API testing and exploration

**Warning**: Direct API access bypasses tool validation. Use with caution.

**Location**: src/tools/system/definitions.ts:35-57

---

#### `system_dev_test_request`

Test REST API endpoints with detailed response information.

**Parameters**:
```json
{
  "method": "GET",
  "endpoint": "/users",
  "body": {},  // Optional
  "headers": {}  // Optional
}
```

**Response Details**:
- HTTP status code
- Response headers
- Response body
- Timing information
- Error details (if any)

**Use Cases**:
- API debugging
- Endpoint testing
- Integration development

**Location**: src/tools/system/definitions.ts:59-87

---

## Common Patterns

### ID Resolution Pattern

Many tools require IDs for resources. Follow this pattern:

```
1. Get list with basic fields: ["id", "name"]
2. Find target by name
3. Use ID in subsequent operation
```

**Example**:
```json
// Step 1: Find product
{"tool": "inventory_products_get", "fields": ["id", "name"]}
// Response: [{id: 123, name: "Milk"}, ...]

// Step 2: Use product ID
{"tool": "inventory_stock_get_by_product", "productId": 123}
```

### Field Selection Strategy

Use minimal fields for lookup, detailed fields for analysis:

```json
// Lookup: Minimal
{"fields": ["id", "name"]}

// Analysis: Contextual
{"fields": ["id", "name", "description", "location_id", "min_stock_amount"]}

// Complete: All relevant
{"fields": ["id", "name", "description", "active", "location_id", "qu_id_stock", "min_stock_amount", "default_best_before_days"]}
```

### Cross-Reference Chains

Common operation sequences:

**Add Stock Flow**:
```
inventory_products_get (find product)
  → system_locations_get (verify location)
  → inventory_stock_entry_add (add stock)
```

**Shopping List from Recipe**:
```
recipes_management_get (find recipe)
  → recipes_fulfillment_get (check what's missing)
  → recipes_add_missing_to_shopping_list (create shopping list)
```

**Stock Transfer**:
```
inventory_products_get (find product)
  → inventory_stock_get_by_product (find stock entries)
  → system_locations_get (verify locations)
  → inventory_stock_entry_transfer (execute transfer)
```

---

## Error Handling

### Common Error Types

| Error Type | Cause | Resolution |
|------------|-------|------------|
| `ValidationError` | Invalid input schema | Check parameter types and required fields |
| `GrocyApiError` | Grocy API rejection | Verify IDs exist, check Grocy instance status |
| `NetworkError` | Connection issues | Verify `GROCY_BASE_URL` and network connectivity |
| `AuthenticationError` | Invalid API key | Check `GROCY_API_KEY` environment variable |
| `NotFoundError` | Resource doesn't exist | Verify ID with get/list operation first |

### Response Size Limiting

Configuration:
```yaml
grocy:
  response_size_limit: 10000  # Characters
```

**Behavior**: Responses exceeding limit are truncated with warning.

**Resolution**: Use field selection to reduce response size or increase limit.

### Validation Patterns

All tools use Zod schema validation:
- Type checking (string, number, boolean, array, object)
- Required field validation
- Enum value validation
- Format validation (dates, URLs)

**Invalid input example**:
```json
// ❌ Wrong
{"productId": "123"}  // String instead of number

// ✅ Correct
{"productId": 123}    // Number
```

---

## Tool Dependencies Graph

```
System Tools
├── system_locations_get ──→ Inventory (all stock/location tools)
├── system_units_get ──→ Inventory (product configuration)
└── system_users_get ──→ Household (user assignment)

Inventory Tools
├── inventory_products_get ──→ Shopping, Recipes, all stock tools
├── inventory_stock_get_* ──→ Stock transactions
└── inventory_locations_get ──→ Stock operations

Recipe Tools
├── recipes_management_get ──→ All recipe operations
├── recipes_fulfillment_get ──→ shopping_list_add_item
└── recipes_consume_ingredients ──→ inventory_stock_entry_consume

Shopping Tools
└── shopping_list_get ──→ shopping_list_remove_item

Household Tools
└── (Minimal dependencies, mostly self-contained)
```

---

**Document Version**: 1.0.0
**Last Updated**: 2025-12-30
**Total Tools**: 44 (Inventory: 14, Recipes: 13, Shopping: 5, Household: 8, System: 5)
**Generated By**: Claude Code - SuperClaude Framework
