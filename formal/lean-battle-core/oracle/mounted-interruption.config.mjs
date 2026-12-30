import base from "./start-turn-reaction.config.mjs";
export default {
  ...base,
  test: {
    ...base.test,
    include: ["formal/lean-battle-core/oracle/mounted-interruption.probe.ts"],
  },
};
