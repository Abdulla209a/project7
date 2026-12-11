import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('owner'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  industryType: text('industry_type').notNull().default('gc'),
  defaultGlOccurrence: integer('default_gl_occurrence').notNull().default(1000000),
  defaultGlAggregate: integer('default_gl_aggregate').notNull().default(2000000),
  defaultAutoLimit: integer('default_auto_limit').notNull().default(1000000),
  defaultWcLimit: integer('default_wc_limit').notNull().default(1000000),
  requireAdditionalInsured: boolean('require_additional_insured').notNull().default(true),
  requirePrimaryNonContributory: boolean('require_primary_non_contributory').notNull().default(true),
  requireWaiverSubrogation: boolean('require_waiver_subrogation').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  planTier: text('plan_tier').notNull().default('starter'),
  status: text('status').notNull().default('active'),
  vendorLimit: integer('vendor_limit').notNull().default(25),
  billingCycle: text('billing_cycle').notNull().default('monthly'),
  stripeCustomerId: text('stripe_customer_id').notNull().default(''),
  currentPeriodEnd: text('current_period_end').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  location: text('location').notNull().default(''),
  status: text('status').notNull().default('active'),
  minGlOccurrence: integer('min_gl_occurrence').notNull().default(1000000),
  minGlAggregate: integer('min_gl_aggregate').notNull().default(2000000),
  minAutoLimit: integer('min_auto_limit').notNull().default(1000000),
  minWcLimit: integer('min_wc_limit').notNull().default(1000000),
  minUmbrellaLimit: integer('min_umbrella_limit').notNull().default(0),
  requireAdditionalInsured: boolean('require_additional_insured').notNull().default(true),
  requirePrimaryNonContributory: boolean('require_primary_non_contributory').notNull().default(true),
  requireWaiverSubrogation: boolean('require_waiver_subrogation').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vendors = pgTable('vendors', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  companyName: text('company_name').notNull(),
  tradeCategory: text('trade_category').notNull(),
  contactName: text('contact_name').notNull().default(''),
  contactEmail: text('contact_email').notNull(),
  phone: text('phone').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vendorAssignments = pgTable('vendor_assignments', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  vendorId: integer('vendor_id')
    .references(() => vendors.id, { onDelete: 'cascade' })
    .notNull(),
  uploadToken: text('upload_token').notNull().unique(),
  complianceStatus: text('compliance_status').notNull().default('pending'),
  lastAuditedAt: timestamp('last_audited_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const certificates = pgTable('certificates', {
  id: serial('id').primaryKey(),
  assignmentId: integer('assignment_id')
    .references(() => vendorAssignments.id, { onDelete: 'cascade' })
    .notNull(),
  insurerName: text('insurer_name').notNull().default(''),
  policyNumber: text('policy_number').notNull().default(''),
  effectiveDate: text('effective_date').notNull().default(''),
  expirationDate: text('expiration_date').notNull().default(''),
  glEachOccurrence: integer('gl_each_occurrence').notNull().default(0),
  glAggregate: integer('gl_aggregate').notNull().default(0),
  autoLimit: integer('auto_limit').notNull().default(0),
  wcLimit: integer('wc_limit').notNull().default(0),
  umbrellaLimit: integer('umbrella_limit').notNull().default(0),
  hasAdditionalInsured: boolean('has_additional_insured').notNull().default(false),
  hasPrimaryNonContributory: boolean('has_primary_non_contributory').notNull().default(false),
  hasWaiverSubrogation: boolean('has_waiver_subrogation').notNull().default(false),
  auditFindingsJson: text('audit_findings_json').notNull().default('[]'),
  rawDocumentName: text('raw_document_name').notNull().default(''),
  aiSummary: text('ai_summary').notNull().default(''),
  uploadedBy: text('uploaded_by').notNull().default('manager'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chaseLogs = pgTable('chase_logs', {
  id: serial('id').primaryKey(),
  assignmentId: integer('assignment_id')
    .references(() => vendorAssignments.id, { onDelete: 'cascade' })
    .notNull(),
  recipientEmail: text('recipient_email').notNull(),
  subject: text('subject').notNull(),
  messageBody: text('message_body').notNull(),
  sentByUserId: integer('sent_by_user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  organizations: many(organizations),
}));

export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  owner: one(users, {
    fields: [organizations.ownerUserId],
    references: [users.id],
  }),
  subscription: one(subscriptions, {
    fields: [organizations.id],
    references: [subscriptions.organizationId],
  }),
  projects: many(projects),
  vendors: many(vendors),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [projects.organizationId],
    references: [organizations.id],
  }),
  assignments: many(vendorAssignments),
}));

export const vendorsRelations = relations(vendors, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [vendors.organizationId],
    references: [organizations.id],
  }),
  assignments: many(vendorAssignments),
}));

export const vendorAssignmentsRelations = relations(vendorAssignments, ({ one, many }) => ({
  project: one(projects, {
    fields: [vendorAssignments.projectId],
    references: [projects.id],
  }),
  vendor: one(vendors, {
    fields: [vendorAssignments.vendorId],
    references: [vendors.id],
  }),
  certificates: many(certificates),
  chaseLogs: many(chaseLogs),
}));

export const certificatesRelations = relations(certificates, ({ one }) => ({
  assignment: one(vendorAssignments, {
    fields: [certificates.assignmentId],
    references: [vendorAssignments.id],
  }),
}));

export const chaseLogsRelations = relations(chaseLogs, ({ one }) => ({
  assignment: one(vendorAssignments, {
    fields: [chaseLogs.assignmentId],
    references: [vendorAssignments.id],
  }),
}));
