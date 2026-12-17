import env from '../config/env.js';

const swaggerDocument = {
  openapi: '3.0.3',

  info: {
    title: 'Job and Professional Networking Platform API',
    version: '1.0.0',
    description:
      'Production-oriented REST API for jobs, applications, professional networking, AI-powered features, subscriptions, payments, advertisements, media, reports, and administration.',
  },

  servers: [
    {
      url: `http://localhost:${env.port || 5000}/api/v1`,
      description: 'Local development server',
    },
  ],

  tags: [
    { name: 'Authentication' },
    { name: 'Users' },
    { name: 'Jobs' },
    { name: 'Applications' },
    { name: 'Recommendations' },
    { name: 'Payments' },
    { name: 'Subscriptions' },
    { name: 'Messages' },
    { name: 'Connections' },
    { name: 'Posts' },
    { name: 'Notifications' },
    { name: 'Media' },
    { name: 'Advertisements' },
    { name: 'Reports' },
    { name: 'Administration' },
    { name: 'Audit Logs' },
    { name: 'Feedback' },
    { name: 'Contact' },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },

    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false,
          },
          message: {
            type: 'string',
            example: 'Request failed',
          },
          errors: {
            type: 'array',
            items: {
              type: 'object',
            },
          },
        },
      },

      Pagination: {
        type: 'object',
        properties: {
          page: {
            type: 'integer',
            example: 1,
          },
          limit: {
            type: 'integer',
            example: 20,
          },
          total: {
            type: 'integer',
            example: 100,
          },
          totalPages: {
            type: 'integer',
            example: 5,
          },
        },
      },

      User: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            example: '65f123456789abcdef123456',
          },
          firstName: {
            type: 'string',
            example: 'John',
          },
          lastName: {
            type: 'string',
            example: 'Doe',
          },
          email: {
            type: 'string',
            format: 'email',
            example: 'john@example.com',
          },
          role: {
            type: 'string',
            example: 'job_seeker',
          },
          status: {
            type: 'string',
            example: 'active',
          },
        },
      },

      Job: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          title: {
            type: 'string',
            example: 'Full-Stack Developer',
          },
          description: {
            type: 'string',
          },
          location: {
            type: 'string',
            example: 'Addis Ababa',
          },
          employmentType: {
            type: 'string',
            example: 'full_time',
          },
          workMode: {
            type: 'string',
            example: 'hybrid',
          },
          experienceLevel: {
            type: 'string',
            example: 'mid',
          },
          status: {
            type: 'string',
            example: 'open',
          },
          isBlocked: {
            type: 'boolean',
            example: false,
          },
          blockReason: {
            type: 'string',
          },
        },
      },

      Application: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          job: {
            type: 'string',
          },
          applicant: {
            type: 'string',
          },
          status: {
            type: 'string',
            example: 'submitted',
          },
        },
      },

      Payment: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          amount: {
            type: 'number',
            example: 500,
          },
          currency: {
            type: 'string',
            example: 'ETB',
          },
          status: {
            type: 'string',
            example: 'pending',
          },
          txRef: {
            type: 'string',
          },
        },
      },

      Subscription: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          plan: {
            type: 'string',
            example: 'pro',
          },
          billingCycle: {
            type: 'string',
            enum: ['monthly', 'yearly'],
            example: 'monthly',
          },
          status: {
            type: 'string',
            example: 'active',
          },
          amount: {
            type: 'number',
            example: 500,
          },
          currency: {
            type: 'string',
            example: 'ETB',
          },
          startDate: {
            type: 'string',
            format: 'date-time',
          },
          endDate: {
            type: 'string',
            format: 'date-time',
          },
        },
      },

      Message: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          sender: {
            type: 'string',
          },
          recipient: {
            type: 'string',
          },
          content: {
            type: 'string',
          },
          readAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
          },
        },
      },

      Connection: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          requester: {
            type: 'string',
          },
          recipient: {
            type: 'string',
          },
          status: {
            type: 'string',
            example: 'pending',
          },
        },
      },

      PostMedia: {
        type: 'object',
        required: ['url'],
        properties: {
          url: { type: 'string', format: 'uri' },
          publicId: { type: 'string', nullable: true },
          type: { type: 'string', enum: ['image', 'video', 'document', 'raw', 'file'] },
          resourceType: { type: 'string', enum: ['image', 'video', 'document', 'raw', 'file'] },
          mimeType: { type: 'string', nullable: true },
          originalName: { type: 'string' },
        },
      },

      Post: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          author: {
            type: 'string',
          },
          content: {
            type: 'string',
          },
          media: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/PostMedia',
            },
          },
        },
      },

      Notification: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          user: {
            type: 'string',
          },
          type: {
            type: 'string',
          },
          title: {
            type: 'string',
          },
          message: {
            type: 'string',
          },
          readAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
          },
        },
      },

      Advertisement: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          advertiser: {
            type: 'string',
          },
          title: {
            type: 'string',
          },
          description: {
            type: 'string',
          },
          targetUrl: {
            type: 'string',
            format: 'uri',
          },
          status: {
            type: 'string',
            example: 'draft',
          },
        },
      },

      Report: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          reporter: {
            type: 'string',
          },
          reporterId: {
            type: 'string',
          },
          type: {
            type: 'string',
          },
          targetType: {
            type: 'string',
            enum: ['user', 'job', 'application', 'post', 'comment', 'message', 'advertisement', 'other'],
          },
          targetId: {
            type: 'string',
          },
          reason: {
            type: 'string',
          },
          urgentSafety: {
            type: 'boolean',
            description: 'True for serious-threat reports routed to active administrators immediately.',
          },
          description: {
            type: 'string',
            description: 'Serious-threat reports require at least 20 characters of detail.',
          },
          priority: {
            type: 'string',
            example: 'medium',
            description: 'Stored on an individual report; moderation case priority is computed from distinct reporter counts.',
          },
          status: {
            type: 'string',
            example: 'pending',
          },
        },
      },
    },
  },

  paths: {
    '/contact': {
      post: {
        tags: ['Contact'],
        summary: 'Send a message to GoldHire support',
        description: 'Public, rate-limited contact form. Delivery uses backend SMTP configuration.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'subject', 'message'],
                properties: {
                  name: { type: 'string', maxLength: 120 },
                  email: { type: 'string', format: 'email', maxLength: 254 },
                  subject: { type: 'string', maxLength: 160 },
                  message: { type: 'string', maxLength: 5000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Message sent to support' },
          400: { description: 'Invalid contact form data' },
          429: { description: 'Contact rate limit exceeded' },
          503: { description: 'Email delivery is not configured' },
        },
      },
    },

    '/feedback': {
      post: {
        tags: ['Feedback'],
        summary: 'Submit public or authenticated feedback',
        description: 'Creates feedback for a visitor or current account. Submission is rate-limited.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['category', 'subject', 'message'],
                properties: {
                  category: {
                    type: 'string',
                    enum: ['feature_suggestion', 'bug_report', 'user_experience', 'general_suggestion'],
                  },
                  subject: { type: 'string', maxLength: 160 },
                  message: { type: 'string', maxLength: 5000 },
                  name: { type: 'string', maxLength: 120 },
                  email: { type: 'string', format: 'email', maxLength: 254 },
                  website: { type: 'string', maxLength: 0 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Feedback submitted' },
          400: { description: 'Invalid feedback data' },
          429: { description: 'Feedback submission rate limit exceeded' },
        },
      },
    },
    '/feedback/mine': {
      get: {
        tags: ['Feedback'],
        summary: 'List feedback submitted by the current user',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "The current user's feedback and moderation status" },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/feedback/admin': {
      get: {
        tags: ['Feedback'],
        summary: 'List all feedback for administrators',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'category',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['feature_suggestion', 'bug_report', 'user_experience', 'general_suggestion'],
            },
          },
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['pending', 'under_review', 'resolved', 'rejected'] },
          },
        ],
        responses: {
          200: { description: 'Filtered feedback records' },
          403: { description: 'Administrator access required' },
        },
      },
    },
    '/feedback/admin/{feedbackId}': {
      patch: {
        tags: ['Feedback'],
        summary: 'Update feedback status or respond as an administrator',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'feedbackId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  status: { type: 'string', enum: ['pending', 'under_review', 'resolved', 'rejected'] },
                  adminResponse: { type: 'string', maxLength: 5000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Feedback updated' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'password'],
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' },
                  email: {
                    type: 'string',
                    format: 'email',
                  },
                  password: {
                    type: 'string',
                    format: 'password',
                  },
                  role: {
                    type: 'string',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'User registered successfully',
          },
          400: {
            description: 'Validation error',
          },
        },
      },
    },

    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate a user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: {
                    type: 'string',
                    format: 'email',
                  },
                  password: {
                    type: 'string',
                    format: 'password',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login successful',
          },
          401: {
            description: 'Invalid credentials',
          },
        },
      },
    },

    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Authenticated user returned',
          },
          401: {
            description: 'Authentication required',
          },
        },
      },
    },

    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile returned',
          },
        },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update current user profile',
        description: 'Pro subscribers may set advertisementPreferences.showAds to control ad visibility. Free users always see ads.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Profile updated',
          },
        },
      },
    },

    '/users/me/profile-views': {
      get: {
        tags: ['Users'],
        summary: "Get current user's unique profile view count",
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Profile view count returned',
          },
        },
      },
    },

    '/users/{userId}': {
      get: {
        tags: ['Users'],
        summary: 'Get a public profile and record a unique view',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'userId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Public profile returned',
          },
          404: {
            description: 'User not found',
          },
        },
      },
    },

    '/jobs': {
      get: {
        tags: ['Jobs'],
        summary: 'Search jobs',
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: {
              type: 'integer',
              default: 1,
            },
          },
          {
            name: 'limit',
            in: 'query',
            schema: {
              type: 'integer',
              default: 20,
            },
          },
          {
            name: 'keyword',
            in: 'query',
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          200: {
            description: 'Jobs returned',
          },
        },
      },

      '/jobs/{jobId}/review-request': {
        post: {
          tags: ['Jobs'],
          summary: 'Request review of a blocked job listing',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'jobId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['reason'],
                  properties: {
                    reason: {
                      type: 'string',
                      minLength: 10,
                      maxLength: 1000,
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: 'Review request submitted' },
            404: { description: 'Job not found or not owned by the employer' },
            409: { description: 'Job is not blocked or already has a pending review' },
          },
        },
      },

      post: {
        tags: ['Jobs'],
        summary: 'Create a job',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Job created',
          },
        },
      },
    },

    '/applications': {
      get: {
        tags: ['Applications'],
        summary: 'Get applications',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Applications returned',
          },
        },
      },

      post: {
        tags: ['Applications'],
        summary: 'Submit a job application',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Application created',
          },
        },
      },
    },

    '/recommendations': {
      get: {
        tags: ['Recommendations'],
        summary: 'Get AI job recommendations',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Recommendations returned',
          },
        },
      },

      '/recommendations/features': {
        get: {
          tags: ['Recommendations'],
          summary: 'Get AI feature availability and matching threshold',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'Current AI feature settings',
            },
          },
        },
      },

      '/recommendations/screen-resume': {
        post: {
          tags: ['Recommendations'],
          summary: 'Screen an application resume against its job',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['applicationId'],
                  properties: {
                    applicationId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description: 'Resume screening result saved to the application',
            },
          },
        },
      },

      post: {
        tags: ['Recommendations'],
        summary: 'Generate AI recommendations',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Recommendations generated',
          },
        },
      },
    },

    '/payments/initialize': {
      post: {
        tags: ['Payments'],
        summary: 'Initialize a payment through Chapa',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Payment initialized',
          },
        },
      },
    },

    '/payments/verify': {
      get: {
        tags: ['Payments'],
        summary: 'Verify a Chapa transaction',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'txRef',
            in: 'query',
            required: true,
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          200: {
            description: 'Payment verification result',
          },
        },
      },
    },

    '/subscriptions': {
      get: {
        tags: ['Subscriptions'],
        summary: 'Get current subscriptions',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Subscriptions returned',
          },
        },
      },

      '/subscriptions/plans': {
        get: {
          tags: ['Subscriptions'],
          summary: 'Get configured Free and Pro plans',
          responses: {
            200: {
              description: 'Plan prices, durations, features, and limits',
            },
          },
        },
      },

      '/subscriptions/current': {
        get: {
          tags: ['Subscriptions'],
          summary: 'Get the current or most recent subscription',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'Current subscription or most recent history item',
            },
          },
        },
      },

      '/subscriptions/access': {
        get: {
          tags: ['Subscriptions'],
          summary: 'Get effective plan access and remaining usage',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'Effective plan, features, limits, and reset periods',
            },
          },
        },
      },

      '/subscriptions/verify': {
        post: {
          tags: ['Subscriptions'],
          summary: 'Verify payment before activating a Pro subscription',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'Verified payment and activated subscription, if successful',
            },
          },
        },
      },

      post: {
        tags: ['Subscriptions'],
        summary: 'Create a subscription',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['plan'],
                properties: {
                  plan: {
                    type: 'string',
                    enum: ['pro'],
                  },
                  billingCycle: {
                    type: 'string',
                    enum: ['monthly', 'yearly'],
                    default: 'monthly',
                  },
                  phoneNumber: {
                    type: 'string',
                  },
                  email: {
                    type: 'string',
                    format: 'email',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Subscription payment initialized',
          },
        },
      },
    },

    '/messages': {
      get: {
        tags: ['Messages'],
        summary: 'Get messages',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Messages returned',
          },
        },
      },

      post: {
        tags: ['Messages'],
        summary: 'Send a message',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Message sent',
          },
        },
      },
    },

    '/messages/{messageId}/attachment': {
      get: {
        tags: ['Messages'],
        summary: 'View or download a message attachment',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'messageId',
            required: true,
            schema: { type: 'string' },
          },
          {
            in: 'query',
            name: 'download',
            required: false,
            schema: { type: 'boolean' },
            description: 'Set to true to download the attachment.',
          },
        ],
        responses: {
          200: {
            description: 'Attachment content. Inline requests return PDFs; download=true returns a downloadable file.',
            content: {
              'application/pdf': {
                schema: { type: 'string', format: 'binary' },
              },
              'application/octet-stream': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          403: { description: 'Access to this message is not allowed' },
          404: { description: 'PDF attachment not found' },
        },
      },
    },

    '/messages/{messageId}/attachment/view-url': {
      get: {
        tags: ['Messages'],
        summary: 'Get an inline Cloudinary URL for a PDF attachment',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'messageId',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Inline PDF URL',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { url: { type: 'string' } } },
              },
            },
          },
          403: { description: 'Access to this message is not allowed' },
          404: { description: 'PDF attachment not found' },
        },
      },
    },

    '/connections': {
      get: {
        tags: ['Connections'],
        summary: 'Get connections',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Connections returned',
          },
        },
      },

      post: {
        tags: ['Connections'],
        summary: 'Create a connection request',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Connection request created',
          },
        },
      },
    },

    '/posts': {
      get: {
        tags: ['Posts'],
        summary: 'Get posts',
        responses: {
          200: {
            description: 'Posts returned',
          },
        },
      },

      '/posts/ai-assist': {
        post: {
          tags: ['Posts'],
          summary: 'Generate an editable post draft',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    content: { type: 'string', maxLength: 3000 },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description: 'AI-generated post draft',
            },
          },
        },
      },

      post: {
        tags: ['Posts'],
        summary: 'Create a post',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          description: 'Upload file attachments to POST /media first, then include their saved URLs and public IDs here.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  content: { type: 'string', maxLength: 20000 },
                  media: {
                    type: 'array',
                    maxItems: 10,
                    items: { $ref: '#/components/schemas/PostMedia' },
                  },
                  visibility: { type: 'string', enum: ['public', 'connections', 'private'] },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Post created or held for moderation',
          },
        },
      },
    },

    '/posts/mine': {
      get: {
        tags: ['Posts'],
        summary: "List the authenticated user's posts",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: {
            description: 'Authenticated user posts returned',
          },
        },
      },
    },

    '/posts/mine/media': {
      get: {
        tags: ['Posts'],
        summary: "List media attached to the authenticated user's posts",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: {
            description: 'Paginated media from the authenticated user posts returned',
          },
        },
      },
    },

    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Get notifications',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Notifications returned',
          },
        },
      },
    },

    '/media': {
      post: {
        tags: ['Media'],
        summary: 'Upload media',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Media uploaded',
          },
        },
      },
    },

    '/media/{mediaId}': {
      put: {
        tags: ['Media'],
        summary: 'Replace an owned media file',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'mediaId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file', 'originalName'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  originalName: { type: 'string', maxLength: 255 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Media replaced' },
          400: { description: 'Invalid file or display name' },
          404: { description: 'Owned media not found' },
        },
      },
    },

    '/advertisements': {
      get: {
        tags: ['Advertisements'],
        summary: 'List advertisements',
        responses: {
          200: {
            description: 'Advertisements returned',
          },
        },
      },

      post: {
        tags: ['Advertisements'],
        summary: 'Create advertisement',
        description:
          'Creates a pending-payment campaign only when the requested placement has capacity for the entire [startDate, startDate + packageDays) interval. Overlapping bookings return 409 with suggested dates.',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Advertisement created',
          },
          409: { description: 'Placement unavailable or capacity not configured' },
        },
      },
    },

    '/advertisements/availability': {
      get: {
        tags: ['Advertisements'],
        summary: 'Check placement availability',
        description:
          'Checks server-side placement capacity for a package duration and returns the nearest available alternative dates when the requested range is full.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'placement', in: 'query', required: true, schema: { type: 'string', enum: ['feed', 'jobs', 'sidebar'] } },
          { name: 'startDate', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'packageDays', in: 'query', required: true, schema: { type: 'integer', enum: [7, 15, 30] } },
        ],
        responses: {
          200: { description: 'Availability and suggested dates returned' },
          409: { description: 'Placement capacity has not been configured' },
        },
      },
    },

    '/admin/advertisements/schedule': {
      get: {
        tags: ['Administration'],
        summary: 'View campaign schedule and placement availability',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'startDate', in: 'query', required: true, schema: { type: 'string', format: 'date-time' } },
          { name: 'endDate', in: 'query', required: true, schema: { type: 'string', format: 'date-time' } },
        ],
        responses: {
          200: { description: 'Campaign schedule and peak placement occupancy returned' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/admin/advertisements/pricing': {
      get: {
        tags: ['Administration'],
        summary: 'View advertisement prices and placement capacities',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Configured prices, capacities, currency, and package durations returned' },
          403: { description: 'Administrator access required' },
        },
      },
      put: {
        tags: ['Administration'],
        summary: 'Configure advertisement prices and placement capacities',
        description:
          'Capacity configuration is serialized against bookings. Exclusive placements require maxAds=1; shared placements accept an administrator-configured maximum.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['prices'],
                properties: {
                  prices: { type: 'object', description: 'Positive package rates by placement and duration' },
                  capacities: { type: 'object', description: 'exclusive/shared type and maxAds by placement' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Prices and capacities saved' },
          400: { description: 'Invalid price or capacity configuration' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/admin/advertisements/{id}/schedule': {
      patch: {
        tags: ['Administration'],
        summary: 'Reschedule a paid advertisement',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['startDate'],
                properties: {
                  startDate: { type: 'string', format: 'date' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Advertisement rescheduled' },
          409: { description: 'New schedule conflicts with placement capacity' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/reports': {
      get: {
        tags: ['Reports'],
        summary: 'Get current user reports',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Reports returned',
          },
        },
      },

      post: {
        tags: ['Reports'],
        summary: 'Submit an individual content report',
        description:
          'Reports are stored separately and each user may report a content item only once. Serious-threat reports require at least 20 characters of detail and are routed to active administrators immediately, regardless of the normal case threshold.',
        security: [{ bearerAuth: [] }],
        responses: {
          201: {
            description: 'Report created',
          },
        },
      },
    },

    '/admin/reports/cases': {
      get: {
        tags: ['Administration'],
        summary: 'List grouped report cases',
        description:
          'Cases are grouped by target and counted by distinct reporters. Non-urgent cases appear only after three distinct users report them; serious-threat cases bypass the threshold. Priorities are normal (3-4), high (5-9), and critical (10 or more) distinct reporters.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'targetType', in: 'query', schema: { type: 'string' } },
          { name: 'reason', in: 'query', schema: { type: 'string' } },
          {
            name: 'minReports',
            in: 'query',
            description: 'Optional higher threshold; values below three do not lower the default.',
            schema: { type: 'integer', minimum: 1 },
          },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['pending', 'under_review', 'resolved', 'dismissed', 'mixed'],
            },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: { description: 'Grouped report cases returned' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/admin/reports/cases/{targetType}/{targetId}': {
      get: {
        tags: ['Administration'],
        summary: 'Get a report case and its paginated reports',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'targetType', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'targetId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: { description: 'Case details and individual reports returned' },
          403: { description: 'Administrator access required' },
          404: { description: 'Report case not found' },
        },
      },
      patch: {
        tags: ['Administration'],
        summary: 'Record a moderation decision',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'targetType', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'targetId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['under_review', 'resolved', 'dismissed'] },
                  action: { type: 'string', enum: ['none', 'warn_user', 'restrict_account', 'remove_content'] },
                  resolution: { type: 'string', maxLength: 5000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Moderation decision recorded' },
          403: { description: 'Administrator access required' },
          409: { description: 'Report case has already been finalized' },
        },
      },
    },

    '/admin/media/posts': {
      get: {
        tags: ['Administration'],
        summary: 'List media posts with report counts',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'removed'] } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: { description: 'Media posts returned' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/admin/media/posts/{id}/moderation': {
      patch: {
        tags: ['Administration'],
        summary: 'Remove or restore a media post',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['removed'],
                properties: {
                  removed: { type: 'boolean' },
                  reason: { type: 'string', minLength: 10, maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Media moderation completed' },
          403: { description: 'Administrator access required' },
          404: { description: 'Post not found' },
        },
      },
    },

    '/admin/dashboard': {
      get: {
        tags: ['Administration'],
        summary: 'Get administration dashboard',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Dashboard returned',
          },
          403: {
            description: 'Administrator access required',
          },
        },
      },
    },

    '/admin/jobs/{id}/block': {
      patch: {
        tags: ['Administration'],
        summary: 'Block or unblock a job listing',
        description: 'Blocking requires a reason that is shown to the job owner.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['blocked'],
                properties: {
                  blocked: { type: 'boolean' },
                  reason: { type: 'string', minLength: 10, maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Job moderation state updated' },
          400: { description: 'A block reason is required when blocking' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/admin/jobs/{id}/review': {
      patch: {
        tags: ['Administration'],
        summary: 'Approve or reject an employer job review request',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['decision'],
                properties: {
                  decision: { type: 'string', enum: ['approve', 'reject'] },
                  decisionReason: { type: 'string', maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Review request decided' },
          409: { description: 'There is no pending review request' },
          403: { description: 'Administrator access required' },
        },
      },
    },

    '/audit-logs': {
      get: {
        tags: ['Audit Logs'],
        summary: 'Get audit logs',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Audit logs returned',
          },
        },
      },
    },
  },
};

export default swaggerDocument;