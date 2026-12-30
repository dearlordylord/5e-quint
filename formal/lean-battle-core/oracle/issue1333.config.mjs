import base from "./start-turn-reaction.config.mjs";
export default {
  ...base,
  test: {
    ...base.test,
    include: ["formal/lean-battle-core/oracle/issue1333.probe.ts"],
  },
};
