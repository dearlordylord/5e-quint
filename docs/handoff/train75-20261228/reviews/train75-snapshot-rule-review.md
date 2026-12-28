# Train75 — four tool-context snapshots, RULE artifact review

**ACCEPT точной конечной delta.** BASE/source `cf544182fa4e5471e831b9c3a4794b4f4b9a5a1c`; четыре actual candidate `.snap` полностью разобраны и построчно сопоставлены с Git bodies этого HEAD. Ни новых tool names, удалённых интерфейсов, изменённых tool/definition counts или посторонних changed rows нет. Я не запускал checks и не менял продукт/snapshots.

| Surface              | Единственная изменённая tool row | Delta                                                                |
| -------------------- | -------------------------------- | -------------------------------------------------------------------- |
| hosted-chatgpt       | resolve_fall_damage_landing      | total/description +28 bytes; input651/output0/definitions0 неизменны |
| localProcess-chatgpt | resolve_fall_damage_landing      | та же +28 bytes и новый одинаковый row hash                          |
| hosted-regular       | fill_battle_hole                 | total/input +673 bytes; description50/output0/definitions0 неизменны |
| localProcess-regular | fill_battle_hole                 | та же +673 bytes                                                     |

Все остальные row objects, их порядок и hashes byte-equivalent. Aggregate totalBytes/responseBytes увеличены ровно на соответствующие28/673. Tool counts hostedChatGPT156/localChatGPT154/regular28/26, definition counts170/38 сохранены. Следовательно прежние PF, Daylight/Sunlight, Silence, Suggestion и Reaction объявления74 не потеряны в snapshot delta. Это сравнение actual snapshot metrics, а не заявление о новом полном gameplay покрытии этих способностей.

Смысл изменений соответствует уже принятым fall source: ChatGPT теперь говорит, что creature реально takes damage, а не только возвращает результат mitigation. Regular input включает принятую FALL_DAMAGE_LANDING_INSTRUCTION: сообщает raw roll1d6/10ft max20d6 или0, engine сам применяет SlowFall/Resistance spell/Resistance/Vulnerability/Immunity/Temporary HP; water half предварительно решает стол, stretched Bond завершается предложенным act перед shared damage. Инструкция672 UTF8 bytes; добавленный разделитель объясняет общий рост673. Ни инструкция, ни snapshot не обещают автоматического измерения высоты или поддержки Stone’s Endurance.

Важно: raw0…120 — правило runtime, не новый формальный максимум schema в этих metadata строках. `environmental-fall-procedures.ts` сохраняет `GREATEST_FALL_DAMAGE=20*6` и refusal выше120, а amount codec обеспечивает неотрицательное целое. Snapshot подтверждает соответствующую guidance20d6, но сам не доказывает numeric boundary execution.

Actual retained stage: pnpm --filter @dnd/mcp test три полных contract files (tool-surface/http-stdio-parity/hosted-protocol-host-factory) с **--update**, child0/38.65555691719055s, JSON22PASS/0FAIL, stdout3files/22tests, four snapshots updated. `settlement.exit`: original0/finalguard0. Это успешное **измерение candidate с update**, не strict non-update snapshot qualification. Changed-paths содержит ровно рассматриваемые четыре snapshot path. Исходные/новые SHA и полные row deltas сохранены в compact row binding; command/stdout/JSON/settlement hashes — в основном binding.

Одобрение относится к семантике этих четырёх candidate bodies. Оно не является продуктовой записью или автоматической baseline политикой, не заменяет дальнейший strict run, public14/API либо readiness всей композиции. Прежние source RULE ограничения остаются.
