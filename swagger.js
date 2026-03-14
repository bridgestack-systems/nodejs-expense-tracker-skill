const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Expense Tracker API',
      version: '1.0.0',
      description: 'A RESTful API for tracking personal expenses with JWT authentication, category-based filtering, and spending analytics.',
      contact: {
        name: 'Expense Tracker API'
      }
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token obtained from /api/auth/login'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            username: { type: 'string', example: 'johndoe' },
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        Expense: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            user_id: { type: 'integer', example: 1 },
            amount: { type: 'number', format: 'float', example: 45.99 },
            category: { type: 'string', example: 'Food', enum: ['Food', 'Transport', 'Housing', 'Entertainment', 'Health', 'Shopping', 'Utilities', 'Other'] },
            description: { type: 'string', example: 'Lunch at restaurant' },
            date: { type: 'string', format: 'date', example: '2024-01-15' },
            created_at: { type: 'string', format: 'date-time' }
          }
        },
        ExpenseInput: {
          type: 'object',
          required: ['amount', 'category', 'date'],
          properties: {
            amount: { type: 'number', format: 'float', example: 45.99, minimum: 0.01 },
            category: { type: 'string', example: 'Food' },
            description: { type: 'string', example: 'Lunch at restaurant' },
            date: { type: 'string', format: 'date', example: '2024-01-15' }
          }
        },
        AuthRegister: {
          type: 'object',
          required: ['username', 'email', 'password'],
          properties: {
            username: { type: 'string', example: 'johndoe', minLength: 3 },
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            password: { type: 'string', example: 'securePassword123', minLength: 6 }
          }
        },
        AuthLogin: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            password: { type: 'string', example: 'securePassword123' }
          }
        },
        AuthResponse: {
          type: 'object',
          properties: {
            token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
            user: { $ref: '#/components/schemas/User' }
          }
        },
        CategorySummary: {
          type: 'object',
          properties: {
            category: { type: 'string', example: 'Food' },
            total: { type: 'number', example: 342.50 },
            count: { type: 'integer', example: 12 },
            percentage: { type: 'number', example: 34.25 }
          }
        },
        MonthlyStats: {
          type: 'object',
          properties: {
            month: { type: 'string', example: '2024-01' },
            total: { type: 'number', example: 1234.56 },
            count: { type: 'integer', example: 28 }
          }
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'An error occurred' }
          }
        }
      }
    },
    tags: [
      { name: 'Auth', description: 'User registration and authentication' },
      { name: 'Expenses', description: 'Expense CRUD operations' },
      { name: 'Analytics', description: 'Spending analytics and summaries' }
    ]
  },
  apis: ['./routes/*.js']
};

const specs = swaggerJsdoc(options);
module.exports = specs;
