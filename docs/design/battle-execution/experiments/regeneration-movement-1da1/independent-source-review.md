# Независимая проверка сертификата Ready Movement

**ALLOW для официального патча сертификата.** На исходнике `1da1bd2f48e6e0b4a22712748785ac4ec14171fa` первый прогон регенерации обновил три отпечатка в `scripts/authored-id-collision-sites.jsonl`. Исходник `readied-release.ts` побайтно совпадает с проверенной версией `ef19b369acf2c94cdfd3bd37243500a7e4c45743`. Новый Git blob сертификата `a30c4be721a7a65791b7b5b4c5f16bd0554db0a8` подтверждён в worktree writer. Обратный `git apply --check` прошёл для официального патча. Патч (`1349-movement-first-regen.patch`, не сохранён в репозитории)

| Spell ID  | Роль в AST               | Идентификатор                          | Вхождений |
| --------- | ------------------------ | -------------------------------------- | --------- |
| `command` | `declaration-identifier` | `command`                              | 1         |
| `command` | `declaration-identifier` | `resolveReleaseReadiedMovementCommand` | 1         |
| `command` | `discriminant-literal`   | `runtimeCommand`                       | 1         |

Во всех трёх строках `FunctionDeclaration:cb6f1ba961ce0b5b9cbe23d70cc609a846f3851f12417492b9392c0c5e712870` заменён на `FunctionDeclaration:fadc8c102c2150ac99424356792822aae2bae27b3eca9c0199da4b9bc1884021`. Отпечаток охватывает внешний AST statement. Публикация прямого Ready Movement добавила вызов `settledMoveOutcomes` до удаления Ready и поле `movements` в результате. Имя функции, параметр `command`, discriminant `runtimeCommand` и выбор процедуры по `releaseReadiedMovement` сохранились. В добавленных выражениях отсутствует проверка ID заклинания Command. [Алгоритм отпечатка](https://github.com/dearlordylord/5e-quint/blob/1da1bd2f48e6e0b4a22712748785ac4ec14171fa/scripts/check-authored-id-dispatch-boundary.cjs#L5169) [Публикация движения](https://github.com/dearlordylord/5e-quint/blob/1da1bd2f48e6e0b4a22712748785ac4ec14171fa/packages/battle-runtime/src/battle-reducer/readied-release.ts#L570)

Я вызвал AST scanner, проверку сообщений, удаление дублей и сборку строк из зафиксированного checker только для `readied-release.ts`. Для Git-исходников `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe` и `1da1bd2f48e6e0b4a22712748785ac4ec14171fa` совпали все 13 строк этого файла со старым и новым сертификатами соответственно. В полном сертификате 2 011 записей о местах и 2 185 вхождений, как и прежде. За пределами трёх отпечатков строки совпали. Checker, правила исключений, allowlist, writer и dependency pins совпадают с `eb1351d274`.

ARM-лог фиксирует успешное завершение 14 writers за 556 секунд и изменение одного сертификата. Первый прогон изменил байты, повтор на финальной ревизии остаётся открытым. Эта сверка исходников и сертификата не удостоверяет прохождение Runtime, Quint или MCP. ARM-лог (`1349-movement-first-regen-arm.log`, не сохранён в репозитории)
