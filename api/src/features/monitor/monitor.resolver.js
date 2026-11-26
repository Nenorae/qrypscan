// File: src/features/monitor/monitor.resolver.js
import * as monitorService from "./monitor.service.js";

export const resolvers = {
  Query: {
    async systemHealth() {
      return monitorService.getSystemHealth();
    },

    async pipelineMonitor(_, { limit = 50, offset = 0, status, search }) {
      return monitorService.getPipelineEntries({ limit, offset, status, search });
    },

    async pipelineSummary() {
      return monitorService.getPipelineSummary();
    },
  },
};

export default resolvers;
