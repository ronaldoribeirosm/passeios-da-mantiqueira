// Singleton Prisma client with soft-delete extension.
// Replaces deprecated prisma.$use() middleware (removed in Prisma 6.16+)
// with the $extends query API introduced in Prisma 4.16.
'use strict';
const { PrismaClient } = require('@prisma/client');

const SOFT_DELETE_MODELS = new Set(['Usuario', 'Documento']);
const FILTER_OPS = new Set(['findMany', 'findFirst', 'findFirstOrThrow', 'count', 'aggregate', 'groupBy']);

function acc(model) { return model[0].toLowerCase() + model.slice(1); }

const base = new PrismaClient();

const prisma = base.$extends({
    query: {
        $allModels: {
            async $allOperations({ model, operation, args, query }) {
                if (!SOFT_DELETE_MODELS.has(model)) return query(args);

                // findUnique cannot accept non-unique where fields, so convert to findFirst
                if (operation === 'findUnique' || operation === 'findUniqueOrThrow') {
                    const where = { ...(args.where || {}), deleted_at: null };
                    const delegate = base[acc(model)];
                    if (operation === 'findUnique') {
                        return delegate.findFirst({ ...args, where });
                    }
                    const row = await delegate.findFirst({ ...args, where });
                    if (!row) {
                        const err = new Error('No ' + model + ' found');
                        err.code = 'P2025';
                        throw err;
                    }
                    return row;
                }

                if (FILTER_OPS.has(operation)) {
                    args = args || {};
                    args.where = args.where || {};
                    if (!('deleted_at' in args.where)) {
                        args.where.deleted_at = null;
                    }
                }

                return query(args);
            }
        }
    }
});

module.exports = prisma;
