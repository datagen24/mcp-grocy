# MCP-Grocy Project Index

**Version**: 2.1.0
**Type**: Model Context Protocol (MCP) Server
**Language**: TypeScript
**License**: MIT

## Quick Navigation

- [Architecture Overview](#architecture-overview)
- [Project Structure](#project-structure)
- [Core Components](#core-components)
- [Tool Categories](#tool-categories)
- [Configuration System](#configuration-system)
- [Development Workflow](#development-workflow)
- [Testing Strategy](#testing-strategy)
- [Related Documentation](#related-documentation)

---

## Architecture Overview

MCP-Grocy is a **Model Context Protocol server** that wraps the Grocy API, providing structured access to grocery management, recipes, shopping lists, and household management through a modular tool-based architecture.

### Key Architecture Patterns

- **Modular Tool System**: 5 independent tool categories with standardized structure
- **Factory Pattern**: Server initialization via `GrocyMcpServer.create()`
- **Dual Configuration**: YAML + environment variable configuration
- **Dynamic Module Loading**: Lazy-loaded tools with caching
- **Protocol-Agnostic**: Supports stdio and HTTP/SSE transports

### Technology Stack

```yaml
Core:
  - TypeScript 5.3.3 (strict mode)
  - Node.js ≥18.0.0
  - MCP SDK: @modelcontextprotocol/sdk ^1.11.4

HTTP Server:
  - Express 5.1.0
  - CORS support
  - SSE (Server-Sent Events)

API Client:
  - Axios 1.6.7
  - Custom error handling
  - Response size limiting

Validation:
  - Zod 3.22.0
  - Runtime schema validation
  - Type-safe configuration

Testing:
  - Vitest 3.1.3
  - Comprehensive coverage
  - Production build validation
```

---

## Project Structure

```
mcp-grocy/
├── src/
│   ├── main.ts                    # Entry point with server startup
│   ├── server/
│   │   ├── mcp-server.ts          # Core MCP server implementation
│   │   ├── http-server.ts         # HTTP/SSE transport layer
│   │   └── resources.ts           # Resource handler implementation
│   ├── tools/                     # Tool module system
│   │   ├── base.ts                # BaseToolHandler with common functionality
│   │   ├── module-loader.ts       # Dynamic module loading with caching
│   │   ├── types.ts               # TypeScript interfaces for tools
│   │   ├── validation-helpers.ts  # Shared validation utilities
│   │   ├── inventory/             # 14 inventory management tools
│   │   ├── recipes/               # 13 recipe and meal planning tools
│   │   ├── shopping/              # 4 shopping list tools
│   │   ├── household/             # 8 household management tools
│   │   └── system/                # 5 system utility tools
│   ├── config/
│   │   ├── index.ts               # Unified ConfigManager with Zod validation
│   │   └── yaml-config.ts         # YAML-specific configuration handling
│   ├── api/
│   │   └── client.ts              # Axios-based Grocy API client
│   ├── utils/
│   │   ├── logger.ts              # Structured logging system
│   │   └── errors.ts              # Centralized error handling
│   ├── types/
│   │   └── index.ts               # Shared TypeScript types
│   └── resources/                 # MCP resource documentation
│       ├── installation.md        # Installation guide
│       ├── config.md              # Configuration reference
│       ├── api-reference.md       # API endpoint documentation
│       ├── examples.md            # Usage examples
│       └── response-format.md     # Response format specification
├── tests/                         # Comprehensive test suite
│   ├── api-client.test.ts
│   ├── config.test.ts
│   ├── integration.test.ts
│   ├── production-*.test.ts
│   └── ...
├── scripts/                       # Build and utility scripts
│   ├── build.js                   # Version templating build script
│   ├── fetch-grocy-api.js         # API documentation updater
│   ├── check-tools.js             # Build verification
│   └── ...
├── build/                         # Compiled JavaScript output (generated)
├── mcp-grocy.yaml.example         # Example configuration file
├── package.json                   # NPM package configuration
├── tsconfig.json                  # TypeScript compiler configuration
├── vitest.config.ts               # Test framework configuration
└── CLAUDE.md                      # Claude Code development guide
```

### Tool Module Structure

Each tool category follows a standardized pattern:

```
src/tools/{category}/
├── index.ts           # Module exports and handler mapping
├── definitions.ts     # Tool definitions with Zod input schemas
├── handlers.ts        # Implementation extending BaseToolHandler
└── handlers.test.ts   # Comprehensive test coverage
```

---

## Core Components

### 1. MCP Server (`src/server/mcp-server.ts`)

**Primary Class**: `GrocyMcpServer`

**Responsibilities**:
- Tool registration and validation
- Request/response processing
- Authentication management
- Protocol handling (stdio, HTTP/SSE)
- Acknowledgment token functionality

**Key Methods**:
- `create()` - Factory method for server initialization
- `parseToolConfiguration()` - YAML tool config parsing
- `setupHandlers()` - Register MCP protocol handlers
- `start()` - Start server with transport selection

**Location**: src/server/mcp-server.ts:31-210

---

### 2. HTTP Server (`src/server/http-server.ts`)

**Endpoints**:
```
GET  /              # Health check and service info
POST /mcp           # Streamable HTTP transport
GET  /mcp/sse       # Server-Sent Events endpoint
POST /mcp/messages  # SSE message handling
```

**Features**:
- Configurable port (default: 8080)
- CORS support
- Session management for SSE
- Graceful shutdown handling

---

### 3. Configuration System (`src/config/`)

**Dual Configuration Approach**:

```yaml
# YAML Configuration (mcp-grocy.yaml)
server:
  enable_http_server: true/false
  http_server_port: 8080

grocy:
  base_url: "https://your-grocy-instance"
  enable_ssl_verify: true/false
  response_size_limit: 10000

tools:
  tool_name:
    enabled: true/false
    ack_token: "CONFIRMATION_TOKEN"
```

**Environment Variable Overrides**:
- `GROCY_API_KEY` - API key (required)
- `GROCY_BASE_URL` - Override YAML base_url
- `LOG_LEVEL` - Logging level
- `NODE_ENV` - Environment mode

**Config Resolution**:
1. Check current directory for `mcp-grocy.yaml`
2. Fallback to project root
3. Apply environment variable overrides
4. Validate with Zod schemas

---

### 4. Tool Module System (`src/tools/`)

**Architecture**:
- **Base Handler** (`base.ts`): Common functionality for all tools
- **Module Loader** (`module-loader.ts`): Dynamic loading with caching
- **Type Definitions** (`types.ts`): TypeScript interfaces

**Tool Categories**:

| Category | Tools | Description |
|----------|-------|-------------|
| **Inventory** | 14 | Stock management, products, transactions, locations |
| **Recipes** | 13 | Recipe management, meal planning, cooking operations |
| **Shopping** | 4 | Shopping lists and locations |
| **Household** | 8 | Chores, tasks, batteries, equipment |
| **System** | 5 | System utilities, locations, units, dev tools |

**Total Tools**: 44

---

### 5. API Client (`src/api/client.ts`)

**Features**:
- Axios-based HTTP client
- `GROCY-API-KEY` header authentication
- SSL verification controls
- Request/response logging
- Response size limiting (memory protection)
- Comprehensive error handling

**Error Types**:
- `GrocyApiError` - API-specific errors
- `NetworkError` - Connection issues
- `ValidationError` - Schema validation failures

---

### 6. Utilities (`src/utils/`)

**Logger** (`logger.ts`):
- Structured logging with categories
- Log levels: ERROR, WARN, INFO, DEBUG, TRACE
- stderr output (avoids stdio interference)
- Category-based filtering

**Error Handler** (`errors.ts`):
- Centralized error management
- Custom error types
- Error context tracking
- Graceful degradation

---

## Tool Categories

### Inventory Tools (14 tools)

**Product Management**:
- `inventory_products_get` - Get products with field selection
- `inventory_products_get_groups` - Get product groups
- `inventory_products_get_price_history` - Price history tracking

**Stock Management**:
- `inventory_stock_get_all` - All stock entries
- `inventory_stock_get_by_product` - Product-specific stock
- `inventory_stock_get_volatile` - Due/expired/missing products
- `inventory_stock_get_by_location` - Location-specific stock

**Stock Transactions**:
- `inventory_stock_entry_add` - Add stock
- `inventory_stock_entry_consume` - Consume stock
- `inventory_stock_entry_transfer` - Transfer between locations
- `inventory_stock_entry_open` - Mark as opened
- `inventory_stock_entry_inventory` - Stock taking

**Location Management**:
- `inventory_locations_get` - Get all locations
- `inventory_locations_search` - Fuzzy search locations

**Cross-References**:
- Products require location IDs → Use `inventory_locations_get`
- Stock operations require product IDs → Use `inventory_products_get`
- Transactions require stock entry IDs → Use `inventory_stock_get_*`

---

### Recipe Tools (13 tools)

**Recipe Management**:
- `recipes_management_get` - Get recipes with field selection
- `recipes_management_get_by_id` - Get specific recipe
- `recipes_management_create` - Create new recipe
- `recipes_management_print_label` - Print Grocycode label

**Recipe Fulfillment**:
- `recipes_fulfillment_get` - Check ingredient availability
- `recipes_fulfillment_get_all` - Overview of all recipes

**Meal Planning**:
- `recipes_mealplan_get` - Get meal plan
- `recipes_mealplan_add` - Add recipe to meal plan
- `recipes_mealplan_remove` - Remove from meal plan

**Cooking Operations**:
- `recipes_consume_ingredients` - Consume recipe ingredients
- `recipes_add_missing_to_shopping_list` - Add missing ingredients
- `recipes_get_ingredient_matching` - Match ingredients to products
- `recipes_add_ingredients_by_name` - Add ingredients by name

**Cross-References**:
- Meal planning requires recipe IDs → Use `recipes_management_get`
- Ingredient matching requires product IDs → Use `inventory_products_get`
- Shopping list integration → Use `shopping_list_add_item`

---

### Shopping Tools (4 tools)

**Shopping List Management**:
- `shopping_list_get` - Get current shopping list
- `shopping_list_add_item` - Add item to list
- `shopping_list_remove_item` - Remove item from list

**Shopping Locations**:
- `shopping_locations_get` - Get all shopping locations

**Printing**:
- `shopping_list_print_thermal` - Print shopping list

**Cross-References**:
- Adding items requires product IDs → Use `inventory_products_get`
- Removing items requires shopping list item IDs → Use `shopping_list_get`

---

### Household Tools (8 tools)

**Chore Management**:
- `household_chores_get` - Get all chores
- `household_chores_execute` - Track chore execution

**Task Management**:
- `household_tasks_get` - Get all tasks
- `household_tasks_complete` - Complete a task

**Battery Management**:
- `household_batteries_get` - Get all batteries
- `household_batteries_charge` - Track battery charging

**Equipment Management**:
- `household_equipment_get` - Get all equipment
- `household_equipment_log_usage` - Log equipment usage

**Cross-References**:
- User tracking requires user IDs → Use `system_users_get`

---

### System Tools (5 tools)

**System Information**:
- `system_info_get` - Get Grocy system information
- `system_users_get` - Get all users
- `system_quantity_units_get` - Get quantity units

**Development Utilities**:
- `system_dev_get_api_keys` - Get API key information
- `system_dev_api_docs` - Get API documentation

**Cross-References**:
- User IDs used in household tools
- Quantity units used in inventory and recipes

---

## Configuration System

### YAML Configuration Structure

```yaml
# Server Configuration
server:
  enable_http_server: true        # Enable HTTP/SSE transport
  http_server_port: 8080          # HTTP server port

# Grocy Instance Configuration
grocy:
  base_url: "https://grocy.example.com"
  enable_ssl_verify: true         # SSL certificate verification
  response_size_limit: 10000      # Max response size (characters)

# Tool Configuration
tools:
  # Inventory Tools
  inventory_products_get:
    enabled: true
  inventory_stock_entry_add:
    enabled: true
    ack_token: "PURPLE_TELESCOPE_SINGING"

  # Recipe Tools
  recipes_management_create:
    enabled: true
    ack_token: "CONFIRM_RECIPE_CREATE"

  # Shopping Tools
  shopping_list_add_item:
    enabled: true
```

### Environment Variables

| Variable | Purpose | Required | Default |
|----------|---------|----------|---------|
| `GROCY_API_KEY` | Grocy API key | ✅ Yes | - |
| `GROCY_BASE_URL` | Grocy instance URL | ❌ No | From YAML |
| `LOG_LEVEL` | Logging level | ❌ No | INFO |
| `LOG_CATEGORIES` | Log category filter | ❌ No | All |
| `NODE_ENV` | Environment mode | ❌ No | production |

### Acknowledgment Token System

**Purpose**: Require confirmation for destructive operations

**Configuration**:
```yaml
tools:
  inventory_stock_entry_consume:
    enabled: true
    ack_token: "CONFIRM_CONSUME"
```

**Behavior**:
- Token appended to successful tool responses
- User must provide token in subsequent call to confirm
- Prevents accidental data modification

---

## Development Workflow

### Build Commands

```bash
# Development
npm run build          # Build TypeScript to JavaScript
npm run watch          # Watch mode (auto-rebuild)
npm run prepare        # Pre-publish build

# Testing
npm test               # Run all tests
npm run test:watch     # Test watch mode

# Development Tools
npm run inspector      # MCP inspector for debugging
npm run check-tools    # Verify build tools

# Utilities
npm run update-api-docs  # Fetch Grocy API documentation
```

### Directory Resolution

The server can run from any directory:
1. Checks current directory for `mcp-grocy.yaml`
2. Falls back to project root
3. Uses built executable: `./build/main.js`

### Commit Convention

Uses **Conventional Commits** with semantic release:
- `feat:` - New features
- `fix:` - Bug fixes
- `refactor:` - Code refactoring
- `docs:` - Documentation changes
- `test:` - Test changes

---

## Testing Strategy

### Test Organization

```
tests/
├── api-client.test.ts              # API client functionality
├── config.test.ts                  # Configuration management
├── config-env-overrides.test.ts    # Environment overrides
├── integration.test.ts             # End-to-end integration
├── module-loader.test.ts           # Module loading system
├── production-*.test.ts            # Production build validation
├── ack-token*.test.ts              # Acknowledgment token system
└── server-tool-integration.test.ts # Server-tool integration

src/tools/*/handlers.test.ts        # Tool-specific unit tests
```

### Coverage Areas

- ✅ API client error handling
- ✅ Configuration validation
- ✅ Tool module loading
- ✅ Server protocol handling
- ✅ Production build verification
- ✅ Acknowledgment token workflow
- ✅ Tool execution and validation

### Test Execution

```bash
npm test                # Run all tests
npm run test:watch      # Watch mode for TDD
```

---

## Related Documentation

### Project Documentation

- [CLAUDE.md](../CLAUDE.md) - Claude Code development guide
- [DOCS.md](../DOCS.md) - User documentation
- [README.md](../README.md) - Project overview
- [SECURITY.md](../SECURITY.md) - Security policy

### MCP Resources

Located in `src/resources/`:
- [installation.md](../src/resources/installation.md) - Installation guide
- [config.md](../src/resources/config.md) - Configuration reference
- [api-reference.md](../src/resources/api-reference.md) - API endpoint documentation
- [examples.md](../src/resources/examples.md) - Usage examples
- [response-format.md](../src/resources/response-format.md) - Response format specification

### Configuration Files

- `mcp-grocy.yaml.example` - Example configuration
- `.env.example` - Environment variable template
- `tsconfig.json` - TypeScript configuration
- `vitest.config.ts` - Test configuration

### GitHub Workflows

Located in `.github/workflows/`:
- `release.yml` - Semantic release automation
- `test.yml` - CI test execution
- `publish-docker.yml` - Docker image publishing
- `version-checks.yml` - Version consistency validation

---

## Quick Reference

### Starting the Server

**Stdio Mode** (default):
```bash
node build/main.js
```

**HTTP/SSE Mode**:
```yaml
# mcp-grocy.yaml
server:
  enable_http_server: true
  http_server_port: 8080
```

### Finding Tool Information

1. **List all tools**: Check `src/tools/*/definitions.ts`
2. **Tool implementation**: Check `src/tools/*/handlers.ts`
3. **Tool tests**: Check `src/tools/*/handlers.test.ts`
4. **Tool configuration**: Check `mcp-grocy.yaml.example`

### Common Development Tasks

| Task | Command/Location |
|------|------------------|
| Add new tool | Create in `src/tools/{category}/` |
| Update configuration | Edit `src/config/index.ts` |
| Add tests | Create in `tests/` or `src/tools/*/handlers.test.ts` |
| Update API client | Edit `src/api/client.ts` |
| Modify logging | Edit `src/utils/logger.ts` |
| Add resources | Create in `src/resources/` |

---

**Document Version**: 1.0.0
**Last Updated**: 2025-12-30
**Generated By**: Claude Code - SuperClaude Framework
