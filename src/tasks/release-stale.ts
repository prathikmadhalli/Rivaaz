import { runReleaseStaleOrders } from "@/lib/stale-orders.server";

export default {
  meta: {
    name: "orders:release-stale",
    description: "Reconcile pending Razorpay orders and restore stock for abandoned sessions",
  },
  async run() {
    const result = await runReleaseStaleOrders();
    return { result };
  },
};
