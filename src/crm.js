// In-memory stand-in for a CRM. Every record is invented.
export function createCrm() {
  const leads = new Map([
    ['L101', { id: 'L101', name: 'Test Lead A', phone: '555-0101', email: 'a@example.com', owner: 'shared-pool', sessions: [] }],
    ['L102', { id: 'L102', name: 'Test Lead A (copy)', phone: '555-0101', email: 'a.alt@example.com', owner: 'shared-pool', sessions: [] }],
    ['L103', { id: 'L103', name: 'Test Lead B', phone: '555-0103', email: 'b@example.com', owner: 'rep-7', sessions: [] }],
  ]);
  return {
    get: async (id) => (leads.has(id) ? structuredClone(leads.get(id)) : null),
    findByPhone: async (phone) => [...leads.values()].filter((l) => l.phone === phone).map((l) => l.id),
    update: async (id, fields) => { Object.assign(leads.get(id), fields); },
    merge: async (keep, remove) => {
      leads.get(keep).altEmail = leads.get(remove).email;
      leads.delete(remove);
    },
  };
}
