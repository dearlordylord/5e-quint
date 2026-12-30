# Владение до terminal result: прогноз до кода

База5e08e4092f, отдельная codex/1349-call-scope. Поручение: тот же Slow/Rebuke, Shield, прежний Rebuke, однократность и отказ повторного возврата. Family BLOCK, без Neon/MCP/production.

Уточнение после трассировки: существующий native уже сохраняет canonical primaryAttackFollowUp frame с work/fills при обычном вопросе после damage Reaction (attack-main4690–4785). Dispatcher resolveActiveInterruptContinuation исполняет его до выбора родительского route. Значит, не требуется новый native cursor или новая callback в Core. Предыдущий сравнительный эскиз NativeRequest был предположением о недостающем общем supertype; конкретный нужный запрос уже есть. Сохранить это отличие, не переписывать старый прогноз задним числом.

Форма A: создавать новый binding на каждый frontier и переносить resume callback. Отвергнута: canonical retained work уже исполняется Runtime, перепривязка не нужна и меняет identity вызова.
Форма B: тот же CoreActivation/CoreWaitAuthority с неизменной binding identity живёт пока активен его nominal outer owner; nativeCheckpoint остаётся provenance/defense window, а не lifetime обычного вызова. Внутренний режим обычного ожидания называем call. При закрытии native окна needsHoles остаётся pending, если outer call ещё существует. Runtime продолжает canonical retained frame; при terminal resolved и top==outer возвращает Core ДО завершения самого outer. Token admission/claim остаётся линейным, после завершения currentToken=null, old token/old binding не имеют права возобновить Core. Выбрано B, без третьего владельца и новых сохранённых стадий.

Типы: CoreWaitBinding.window = call|attackHit|question; Call owner = существующий CoreActivation+authority; return = существующий deferredCoreReturn(binding). Никакого case Slow/имени правила/типичного Hole в Runtime.

Цена: CoreWait lifetime, lifecycle close/terminal-return interception, несколько внутренних литералов/проб; native handler и Core weapon/ray не менять. Нужны наблюдаемые retry/однократность + replay завершённого токена, независимый Quint мост того же Slow/Rebuke, прежние Shield/Rebuke. Прогноз6–8файлов, один первый узкий серверный опыт, далее только оправданные проверки/causal controls. Полная цена включает найденный ремонт canonical dispatch/ownership, если понадобится. Новые generic API вне этого среза не строить.

[ ] Scope — держится ли тот же call owner через native ordinary question.
[ ] References — existing canonical frame, ADR0009/0010, SRD equipment108 иspells87/3129/3134; skip external prior art.
[ ] Isolated throwaway — свой worktree, targeted runtime change, ни production switch, ни нового семейства.
[ ] Alternatives — A/B выше, B выбран до кода.
[ ] Verify real TS — Slow/retry/one effect/slot/damage/Ready, old token refusal and no extra resume; old Shield/Rebuke, retained Quint bridge.
[ ] Present outcome — separate observations, behavior, architecture limits; preserve failed attempts; code/receipts in origin.

Факт промежуточного df633:20/20 narrow tests, Core прошёл тот же Slow/Rebuke и старые Shield/Rebuke. Первый script не фиксировалQUINT_SEED и внешний MBT_TRACES не передался через srv, поэтому фактически4traces по новымRebuke cases; не приписывать ему заранее6или3trace. В итоговых scripts seed731/6trace заданы внутри.

315ee:81/81 в11files:32 выбранных/native/cold/model cases и49регрессий admission/unwind/continuation/холодныйRay.72 выполнения6фиксированныхпутей×2режима×6повторов, не72композиции. Полная статика покаидёт. Включены реальные producer-exited Slow consumers(use/decline), не только restore в одном процессе.

73a:только+10/-1втесте по замечанию того жеSol, без изменения Runtime/QNT/cold. Явно0возвратов caller pause доSlow/послеошибки,1послеверногоответа. Оригинальные всеpause<=1 и stale-token/no-extra-resume сохранены. Тот жеSol поддержалbounded, familyBLOCK; следующаяselectedchildadmission всёещё только под исходным nativeCheckpoint. Повторной общей регрессии после test-onlydelta нет, отдельный exact73 focused8+types/lint/owner-control.

Контроли315:убратьcalllifetime→4SlowMBTfail на настоящемRebukeDamage,8oldcasespass; отключитьобаtoken-gate→обаone-shotтеста ловят [1,1]→[2,2] после повторнойзавершённойоперации,неinit. Bytesвосстановлены. Полныйnativehandler/Coreauthor/старыеQNTне менялись.

## Final receipt
Bounded experiment complete at 73a6445b7eb1c8e7c52a0ee21b5c1dff259044a8. See call-scope-outcome.md for checked receipts and remaining family BLOCK.
