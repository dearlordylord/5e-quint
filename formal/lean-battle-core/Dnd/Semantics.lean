import Dnd.Rules

/-!
# Global theorems about what the rules mean

Readiness, progress and termination hold for an interpreter that applies a damage roll
nobody earned. These theorems do not: they relate what is asked to what happened, for every
well-formed rule set and every run.
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State}

/-! ## Every blow has its own attack roll -/

/-- The Hole is about an operation that satisfies `p`. -/
def State.asks (s : State) (p : Instr → Bool) : Bool :=
  match s.stack with
  | .proc _ (i :: _) :: _ => p i
  | _ => false

/-- How many of the inputs, given from `s` on, answered an operation that satisfies `p`. -/
def tally (rs : RuleSet) (p : Instr → Bool) : State → List Input → Nat
  | _, [] => 0
  | s, i :: is => (s.asks p).toNat +
      match step rs s i with
      | .ok m => tally rs p m is
      | .error _ => 0

def Instr.isAttack (i : Instr) : Bool := match i.op with | .attackRoll _ => true | _ => false

/-- The damage of an attack that hit. -/
def Instr.isBlow (i : Instr) : Bool :=
  (match i.guard with | .hit | .hitUpTo _ => true | _ => false) &&
    match i.op with | .damage .. | .saveDamage .. => true | _ => false

/-- Blows before the next attack roll. -/
def blows : List Instr → Nat
  | [] => 0
  | i :: is => if i.isAttack then 0 else i.isBlow.toNat + blows is

/-- At most one blow for each attack roll of a body. -/
def singleBlows : List Instr → Bool
  | [] => true
  | i :: is => (!i.isAttack || decide (blows is ≤ 1)) && singleBlows is

/-- `by decide` for a concrete rule set. -/
def RuleSet.SingleBlows (rs : RuleSet) : Prop :=
  (∀ a ∈ rs.actions, singleBlows a.body = true) ∧ ∀ r ∈ rs.reactions, singleBlows r.body = true

instance (rs : RuleSet) : Decidable rs.SingleBlows := inferInstanceAs (Decidable (_ ∧ _))

/-- Blows that an attack roll already made has paid for. -/
def Frame.due : Frame → Nat
  | .proc ctx todo => if ctx.attack.isSome then blows todo else 0
  | _ => 0

def Frame.single : Frame → Bool
  | .proc _ todo => singleBlows todo
  | .volley _ _ _ _ body => singleBlows body
  | .offer _ spec _ => singleBlows spec.body
  | .cast _ spec _ _ => singleBlows spec.body
  | .window _ => true

def due (fs : List Frame) : Nat := (fs.map Frame.due).sum

private theorem due_cons (f : Frame) (fs : List Frame) : due (f :: fs) = f.due + due fs := by
  simp [due]
private theorem due_append (fs gs : List Frame) : due (fs ++ gs) = due fs + due gs := by
  simp [due]
private theorem due_zero {fs : List Frame} (h : ∀ f ∈ fs, f.due = 0) : due fs = 0 := by
  induction fs with
  | nil => rfl
  | cons f fs ih => rw [due_cons, h f (by simp), ih fun g hg => h g (by simp [hg])]

private theorem runAuto_due (ctx : Ctx) (todo : List Instr) (s : State) :
    let r := runAuto rs ctx todo s
    (Frame.proc r.2.1 r.2.2).due ≤ (Frame.proc ctx todo).due ∧
      (singleBlows todo = true → singleBlows r.2.2 = true) := by
  induction todo generalizing ctx s with
  | nil => exact ⟨Nat.le_refl _, id⟩
  | cons i is ih =>
    unfold runAuto; split
    · exact ⟨Nat.le_refl _, id⟩
    · obtain ⟨h₁, h₂⟩ := ih (ctx.skip i) (exec rs s ctx i)
      refine ⟨Nat.le_trans h₁ ?_, fun h => h₂ (Bool.and_eq_true_iff.mp h).2⟩
      cases hop : i.op <;> simp [Frame.due, Ctx.skip, blows, Instr.isAttack, hop] <;>
        split <;> omega

private theorem spawn_due (hs : rs.SingleBlows) {m : State} {ctx : Ctx} {t : Trigger} {f : Frame}
    (h : f ∈ spawn rs m ctx t) : f.due = 0 ∧ f.single = true := by
  obtain ⟨r, _, x, hx, _, _, ⟨_, h⟩ | ⟨_, rfl⟩⟩ := mem_spawn_iff.mp h
  · rcases mem_consequences h with rfl | ⟨_, _, _, _, z, _, _, _, _, _, rfl, _, _, hz, _, hb⟩
    · unfold consequence; split
      · exact ⟨rfl, hs.2 x hx⟩
      · exact ⟨by simp [reaction, Frame.due], hs.2 x hx⟩
    · refine ⟨by simp [Frame.due, hz], ?_⟩
      rcases hb with rfl | rfl
      · exact hs.2 x hx
      · -- What adds up is no attack roll, so nothing that is left out has parted two blows.
        have key : ∀ l : List Instr, blows (l.filter (!·.op.adds)) ≤ blows l ∧
            (singleBlows l = true → singleBlows (l.filter (!·.op.adds)) = true) := fun l => by
          induction l with
          | nil => exact ⟨Nat.le_refl _, id⟩
          | cons i l ih =>
            rw [List.filter_cons]; split
            · simp only [blows, singleBlows, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq]
              refine ⟨by split <;> omega, fun h => ⟨h.1.imp id fun h' => Nat.le_trans ih.1 h', ih.2 h.2⟩⟩
            · rename_i ha
              have : i.isAttack = false := by revert ha; unfold Instr.isAttack; cases i.op <;> simp [Op.adds]
              simp only [blows, singleBlows, this, Bool.and_eq_true]
              exact ⟨by simp; omega, fun h => ih.2 h.2⟩
        exact (key _).2 (hs.2 x hx)
  · exact ⟨rfl, hs.2 x hx⟩

/-- A spell that takes effect owes nothing for earlier attacks. -/
private theorem perform_due (hs : rs.SingleBlows) (a : CreatureId) (spec : ActionSpec)
    (ts : List CreatureId) (fs : Facts) (hspec : singleBlows spec.body = true) (s : State) :
    ∀ f ∈ (perform rs s a spec ts fs).stack, f.due = 0 ∧ f.single = true := by
  intro f hf
  unfold perform at hf; split at hf
  · rcases mem_actionFrames hf with ⟨_, _, _, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩
    · exact spawn_due hs hf
    · exact ⟨rfl, hspec⟩
    · exact ⟨rfl, hspec⟩
  · cases hf

private theorem unwindWith_due (hs : rs.SingleBlows) {inner : State → State}
    (hin : ∀ s : State, (∀ f ∈ s.stack, f.due = 0 ∧ f.single = true) →
      due (inner s).stack = 0 ∧ ∀ f ∈ (inner s).stack, f.single = true) (fs : List Frame) (s : State)
    (h : ∀ f ∈ fs, f.single = true) :
    due (unwindWith rs inner fs s).stack ≤ due fs ∧
      ∀ f ∈ (unwindWith rs inner fs s).stack, f.single = true := by
  induction fs generalizing s with
  | nil => simp [unwindWith, due]
  | cons f fs ih =>
    have ih := fun u => ih u fun g hg => h g (by simp [hg])
    have skip : ∀ u, due (unwindWith rs inner fs u).stack ≤ due (f :: fs) ∧
        ∀ g ∈ (unwindWith rs inner fs u).stack, g.single = true :=
      fun u => ⟨Nat.le_trans (ih u).1 (by rw [due_cons]; omega), (ih u).2⟩
    cases f with
    | offer | volley | window =>
      unfold unwindWith; split
      · exact ⟨Nat.le_refl _, h⟩
      · exact skip s
    | proc ctx todo =>
      obtain ⟨h₁, h₂⟩ := runAuto_due (rs := rs) ctx todo s
      unfold unwindWith; split <;> rename_i heq <;> rw [heq] at h₁ h₂
      · exact skip _
      · split
        · have hsub := belowCast_sublist rs ‹State› fs
          refine ⟨?_, fun g hg => h g (List.mem_cons_of_mem _ (hsub.subset hg))⟩
          have : ∀ {l m : List Frame}, l.Sublist m → due l ≤ due m := fun h => by
            induction h with
            | slnil => exact Nat.le_refl _
            | cons _ _ ih => rw [due_cons]; omega
            | cons_cons _ _ ih => rw [due_cons, due_cons]; omega
          have := this hsub
          simp only [due_cons]; omega
        · refine ⟨by simp only [due_cons]; exact Nat.add_le_add_right h₁ _, fun g hg => ?_⟩
          rcases List.mem_cons.mp hg with rfl | hg
          · exact h₂ (h (.proc ctx todo) (by simp))
          · exact h g (by simp [hg])
    | cast a spec ts facts =>
      obtain ⟨h₁, h₂⟩ := hin _ (perform_due hs a spec ts facts (h (.cast a spec ts facts) (by simp)) s)
      unfold unwindWith; dsimp only; split
      · exact skip _
      · refine ⟨by simp only [due_append, due_cons]; omega, fun g hg => ?_⟩
        rcases List.mem_append.mp hg with hg | hg
        · exact h₂ g hg
        · exact h g (by simp [hg])

private theorem unwind_due (hs : rs.SingleBlows) (fs : List Frame) (s : State)
    (h : ∀ f ∈ fs, f.single = true) :
    due (unwind rs fs s).stack ≤ due fs ∧ ∀ f ∈ (unwind rs fs s).stack, f.single = true := by
  refine unwindWith_due hs (fun s h => ?_) fs s h
  have := unwindWith_due hs (inner := fun s => { s with stack := [] }) (fun _ _ => by simp [due])
    s.stack s fun f hf => (h f hf).2
  rw [due_zero fun f hf => (h f hf).1] at this
  exact ⟨Nat.le_zero.mp this.1, this.2⟩

private theorem unwindTurn_due (hs : rs.SingleBlows) {m : State}
    (h : ∀ f ∈ m.stack, f.single = true) :
    due (unwindTurn rs m).stack ≤ due m.stack ∧ ∀ f ∈ (unwindTurn rs m).stack, f.single = true := by
  have hbase := unwind_due hs m.stack m h
  unfold unwindTurn
  dsimp only
  split
  · let p := unwind rs m.stack m
    let e := endTurn rs p p.heard
    have hsp : ∀ f ∈ e.stack, f.due = 0 ∧ f.single = true := by
      intro f hf
      rcases List.mem_append.mp hf with hf | hf
      · obtain ⟨ctx, hf⟩ := mem_turnFrames hf; exact spawn_due hs hf
      · obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hf; exact ⟨rfl, rfl⟩
    have ht := unwind_due hs e.stack e (fun f hf => (hsp f hf).2)
    rw [due_zero fun f hf => (hsp f hf).1] at ht
    exact ⟨Nat.le_trans ht.1 (Nat.zero_le _), ht.2⟩
  · exact hbase

private theorem phaseFrames_due (hs : rs.SingleBlows) (s : State) :
    ∀ f ∈ StablePublic.phaseFrames rs s, f.due = 0 ∧ f.single = true := by
  intro f hf
  rcases StablePublic.mem_phaseFrames hf with hf | ⟨a,op,_,_,rfl,hop⟩
  · obtain ⟨_,hf⟩ := mem_turnFrames hf
    exact spawn_due hs hf
  · cases op <;> first | (cases hop; done) | exact ⟨rfl,rfl⟩

private theorem enter_due (hs : rs.SingleBlows) (s : State) :
    due (StablePublic.enter rs s).stack = 0 ∧
      ∀ f ∈ (StablePublic.enter rs s).stack, f.single = true := by
  have hp := phaseFrames_due hs (StablePublic.begin s)
  have hu := unwind_due hs _ (StablePublic.begin s) (fun f hf => (hp f hf).2)
  rw [due_zero fun f hf => (hp f hf).1] at hu
  exact ⟨Nat.le_zero.mp hu.1,hu.2⟩

private theorem endEffects_due (hs : rs.SingleBlows) (s : State) :
    due (StablePublic.endEffects rs s).stack = 0 ∧
      ∀ f ∈ (StablePublic.endEffects rs s).stack, f.single = true := by
  let e := endTurn rs s s.heard
  have hp : ∀ f ∈ e.stack, f.due = 0 ∧ f.single = true := by
    intro f hf
    rcases List.mem_append.mp hf with hf | hf
    · obtain ⟨_,hf⟩ := mem_turnFrames hf
      exact spawn_due hs hf
    · obtain ⟨r,_,rfl,_⟩ := mem_windows.mp hf
      exact ⟨rfl,rfl⟩
  have hu := unwind_due hs e.stack e (fun f hf => (hp f hf).2)
  rw [due_zero fun f hf => (hp f hf).1] at hu
  exact ⟨Nat.le_zero.mp hu.1,hu.2⟩

private theorem visit_due (hs : rs.SingleBlows) (s : State) (p : Nat)
    (h : ∀ f ∈ s.stack, f.single = true) :
    match StablePublic.visit rs s p with
    | .quiet t | .stopped _ t => due t.stack ≤ due s.stack ∧ ∀ f ∈ t.stack, f.single = true := by
  have hm := enter_due hs (StablePublic.select s p)
  have he := endEffects_due hs (StablePublic.enter rs (StablePublic.select s p))
  have hm' := Nat.le_trans (Nat.le_of_eq hm.1) (Nat.zero_le (due s.stack))
  have he' := Nat.le_trans (Nat.le_of_eq he.1) (Nat.zero_le (due s.stack))
  cases ho : s.outcome? with
  | some w =>
    simp only [StablePublic.visit,ho]
    exact ⟨Nat.zero_le _,by simp [StablePublic.terminal]⟩
  | none =>
    by_cases hp : p < s.order.length
    · simp only [StablePublic.visit,ho,hp,↓reduceIte]
      by_cases hd : (StablePublic.select s p).lifeOf ((StablePublic.select s p).actorId?.getD 0) = .dead
      · simp only [hd,↓reduceIte]
        exact ⟨Nat.le_refl _,h⟩
      · simp only [hd,↓reduceIte]
        by_cases hord : ((StablePublic.enter rs (StablePublic.select s p)).order != s.order) = true
        · simp only [hord,↓reduceIte]
          exact ⟨hm',hm.2⟩
        · simp only [hord]
          cases hout : (StablePublic.enter rs (StablePublic.select s p)).outcome? with
          | some w =>
            exact ⟨Nat.zero_le _,by simp [StablePublic.terminal]⟩
          | none =>
            by_cases hstack : ((StablePublic.enter rs (StablePublic.select s p)).stack != []) = true
            · simp only [hstack,↓reduceIte]
              exact ⟨hm',hm.2⟩
            · simp only [hstack]
              by_cases hlive : (StablePublic.enter rs (StablePublic.select s p)).aliveAt
                  (StablePublic.enter rs (StablePublic.select s p)).turn = true
              · simp only [hlive,↓reduceIte]
                exact ⟨hm',hm.2⟩
              · simp only [hlive]
                by_cases heord : ((StablePublic.endEffects rs (StablePublic.enter rs
                    (StablePublic.select s p))).order != s.order) = true
                · simp only [heord,↓reduceIte]
                  exact ⟨he',he.2⟩
                · simp only [heord]
                  cases heout : (StablePublic.endEffects rs (StablePublic.enter rs
                      (StablePublic.select s p))).outcome? with
                  | some w =>
                    exact ⟨Nat.zero_le _,by simp [StablePublic.terminal]⟩
                  | none =>
                    by_cases hestack : ((StablePublic.endEffects rs (StablePublic.enter rs
                        (StablePublic.select s p))).stack != []) = true
                    all_goals simp only [hestack,↓reduceIte]; exact ⟨he',he.2⟩
    · simp only [StablePublic.visit,ho,hp,↓reduceIte]
      exact ⟨Nat.le_refl _,h⟩

private theorem scan_due (hs : rs.SingleBlows) (ps : List Nat) (s : State)
    (h : ∀ f ∈ s.stack, f.single = true) :
    due (StablePublic.scan rs ps s).state.stack ≤ due s.stack ∧
      ∀ f ∈ (StablePublic.scan rs ps s).state.stack, f.single = true := by
  induction ps generalizing s with
  | nil =>
    unfold StablePublic.scan
    split
    · exact ⟨Nat.zero_le _,by simp [StablePublic.terminal]⟩
    · exact ⟨Nat.le_refl _,h⟩
  | cons p ps ih =>
    have hv := visit_due hs s p h
    cases he : StablePublic.visit rs s p with
    | stopped why t => simpa only [StablePublic.scan,he] using hv
    | quiet t =>
      simp only [he] at hv
      obtain ⟨h₁,h₂⟩ := ih t hv.2
      simpa only [StablePublic.scan,he] using And.intro (Nat.le_trans h₁ hv.1) h₂

private theorem advance_due (hs : rs.SingleBlows) (s : State)
    (h : ∀ f ∈ s.stack, f.single = true) :
    due (StablePublic.advance rs s).state.stack ≤ due s.stack ∧
      ∀ f ∈ (StablePublic.advance rs s).state.stack, f.single = true := by
  unfold StablePublic.advance
  split
  · exact scan_due hs _ (StablePublic.endBoundary s) h
  · exact ⟨Nat.le_refl _,h⟩

private theorem settle_due (hs : rs.SingleBlows) {m : State} (h : ∀ f ∈ m.stack, f.single = true) :
    due (settle rs m).stack ≤ due m.stack ∧ ∀ f ∈ (settle rs m).stack, f.single = true := by
  unfold settle; split
  · exact ⟨Nat.zero_le _, by simp⟩
  · dsimp only
    obtain ⟨h₁, h₂⟩ := unwindTurn_due hs h
    split
    · obtain ⟨k₁,k₂⟩ := advance_due hs (unwindTurn rs m) h₂
      exact ⟨Nat.le_trans k₁ h₁,k₂⟩
    · exact ⟨h₁, h₂⟩

private theorem resolve_attack (s : State) (ctx : Ctx) {i : Instr} (input : Input) (held : Bool)
    (h : i.isAttack = false) :
    (resolve rs s ctx i input held).2.1.attack.isSome = ctx.attack.isSome := by
  unfold resolve; split <;> first
    | rfl
    | (rw [(attempt_state rs s ctx _ _ _ _ _).2.2.2.1]; done)
    | (rw [(does_cases rs s ctx _ _).2.1.2.2]; done)
    | (dsimp only; generalize hr : rs.deal s _ _ = r
       rw [(deal_cases hr).2.1.2.2]; try simp [RuleSet.facing])
    | (dsimp only; split
       · rfl
       · generalize hr : rs.deal s _ _ = r
         rw [(deal_cases hr).2.1.2.2]; rfl)
    | (split
       · generalize hr : rs.deal s _ _ = r
         rw [(deal_cases hr).2.1.2.2]
       · rfl)
    | (split <;> rfl)
    | simp_all [Instr.isAttack]

/-- What is left of an operation is no new blow. -/
private theorem later_blows (i : Instr) (t : Option Trigger) (b : Bool) (todo : List Instr) :
    blows (i.later t b ++ todo) = blows todo ∧ singleBlows (i.later t b ++ todo) = singleBlows todo := by
  unfold Instr.later Instr.wait; cases b <;> split <;> split <;> simp [blows, singleBlows, Instr.isAttack, Instr.isBlow]

private theorem step_blows (hs : rs.SingleBlows) {i : Input} (h : s.Ready rs)
    (hsingle : ∀ f ∈ s.stack, f.single = true) (ha : step rs s i = .ok s') :
    (s.asks Instr.isBlow).toNat + due s'.stack ≤ (s.asks Instr.isAttack).toNat + due s.stack ∧
      ∀ f ∈ s'.stack, f.single = true := by
  -- It is enough to look at the state before `settle`.
  have key : ∀ m : State, (∀ f ∈ m.stack, f.single = true) →
      (s.asks Instr.isBlow).toNat + due m.stack ≤ (s.asks Instr.isAttack).toNat + due s.stack →
      (s.asks Instr.isBlow).toNat + due (settle rs m).stack ≤
        (s.asks Instr.isAttack).toNat + due s.stack ∧
          ∀ f ∈ (settle rs m).stack, f.single = true := fun m hm hle =>
    let ⟨h₁, h₂⟩ := settle_due hs hm; ⟨by omega, h₂⟩
  obtain ⟨_, _, _, ha⟩ := h.accepted ha
  cases ha with
  | @endTurn fs hole =>
    have hsp : ∀ f ∈ (endTurn rs s fs).stack, f.due = 0 ∧ f.single = true := fun f hf =>
      (List.mem_append.mp hf).elim (fun hf => let ⟨_, hf⟩ := mem_turnFrames hf; spawn_due hs hf)
        fun hf => by obtain ⟨_, _, rfl, _⟩ := mem_windows.mp hf; exact ⟨rfl, rfl⟩
    refine key _ (fun f hf => (hsp f hf).2) ?_
    rw [due_zero fun f hf => (hsp f hf).1]; simp [State.asks, hole]
  | @use a actor id targets _ spec ts fs hole _ _ hspec =>
    have hb := hs.1 spec (List.mem_of_find?_eq_some hspec)
    have hsp : ∀ f ∈ (launch rs s a spec ts fs).stack, f.due = 0 ∧ f.single = true := by
      intro f hf
      rcases mem_launch hf with ⟨_, _, _, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩ | rfl
      · exact spawn_due hs hf
      · exact ⟨rfl, hb⟩
      · exact ⟨rfl, hb⟩
      · exact ⟨rfl, hb⟩
    refine key _ (fun f hf => (hsp f hf).2) ?_
    rw [due_zero fun f hf => (hsp f hf).1]; simp [State.asks, hole]
  | @legend r actor id targets _ spec ts fs rest hole _ _ hspec =>
    rw [hole] at hsingle
    have hb := hs.1 spec (List.mem_of_find?_eq_some hspec)
    have hsp : ∀ f ∈ (launch rs s r spec ts fs).stack, f.due = 0 ∧ f.single = true := by
      intro f hf
      rcases mem_launch hf with ⟨_, _, _, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩ | rfl
      · exact spawn_due hs hf
      · exact ⟨rfl, hb⟩
      · exact ⟨rfl, hb⟩
      · exact ⟨rfl, hb⟩
    refine key _ (fun f hf => (List.mem_append.mp hf).elim (fun hf => (hsp f hf).2)
      fun hf => hsingle f (List.mem_cons_of_mem _ hf)) ?_
    dsimp only
    rw [due_append, due_zero fun f hf => (hsp f hf).1]; simp [State.asks, hole, due_cons, Frame.due]
  | @pass r rest hole _ =>
    rw [hole] at hsingle
    refine key _ (fun f hf => hsingle f (List.mem_cons_of_mem _ hf)) ?_
    simp [State.asks, hole, due_cons, Frame.due]
  | @react r spec ctx rest fs hole _ =>
    rw [hole] at hsingle
    refine key _ (fun f hf => ?_) ?_
    · rcases List.mem_cons.mp hf with rfl | hf
      · have := hsingle (.offer r spec ctx) (by simp)
        unfold response; split
        · split
          · exact this
          · rfl
        · cases spec.aim <;> exact this
      · have := alterRoll_all (φ := fun f => f.single = true) (ctx := ctx) (as := spec.alters)
          (fun _ _ => rfl) (fun _ _ _ => rfl) (fun f hf => hsingle f (List.mem_cons_of_mem _ hf))
        exact this f hf
    · have : due (alterRoll ctx spec.alters rest) = due rest := by
        unfold due; rw [alterRoll_map ctx spec.alters
          (fun x _ => by simp only [Frame.due, (Ctx.alters_keep spec.alters x).2.2]) fun _ _ _ => rfl]
      have hd : (response s ctx r spec fs).due = 0 := by
        unfold response; split
        · split <;> rfl
        · cases spec.aim <;> simp [Frame.due, reaction]
      simp [State.asks, hole, due_cons, hd, this]
  | @decline r spec ctx rest hole _ =>
    rw [hole] at hsingle
    refine key _ (fun f hf => hsingle f (List.mem_cons_of_mem _ hf)) ?_
    simp [State.asks, hole, due_cons, Frame.due]
  | @volley a ps ts fs body rest c k hole _ _ =>
    rw [hole] at hsingle
    refine key _ (fun f hf => ?_) ?_
    · rcases List.mem_append.mp hf with hf | hf
      · obtain ⟨_, _, rfl⟩ := List.mem_map.mp hf
        exact hsingle (.volley a ps ts fs body) (by simp)
      · exact hsingle f (by simp [hf])
    · dsimp only
      rw [due_append, due_zero (fs := ts.map _) fun f hf => by
        obtain ⟨_, _, rfl⟩ := List.mem_map.mp hf; rfl]
      simp [State.asks, hole, due_cons, Frame.due]
  | @roll ctx op todo rest n _ hole hn _ =>
    rw [hole] at hsingle
    have hop := hsingle (.proc ctx (op :: todo)) (by simp)
    obtain ⟨hone, htodo⟩ := Bool.and_eq_true_iff.mp hop
    refine key _ (fun f hf => ?_) ?_
    · simp only [answer, List.mem_append, List.mem_cons] at hf
      rcases hf with hf | rfl | hf
      · obtain ⟨_, hf⟩ := mem_spawn? hf; exact (spawn_due hs hf).2
      · exact (later_blows op _ _ todo).2.trans htodo
      · obtain ⟨y, as, hsway⟩ := sway_eq s ctx op.op i rest
        rw [hsway] at hf
        exact alterRoll_all (φ := fun f => f.single = true) (fun _ _ => rfl) (fun _ _ _ => rfl)
          (fun f hf => hsingle f (by simp [hf])) f hf
    · have hsw : due (sway s ctx op.op i rest) = due rest := by
        obtain ⟨y, as, hsway⟩ := sway_eq s ctx op.op i rest
        unfold due; rw [hsway, alterRoll_map y as
          (fun x _ => by simp only [Frame.due, (Ctx.alters_keep as x).2.2]) fun _ _ _ => rfl]
      simp only [answer]
      rw [due_append, due_cons, due_zero (fs := spawn? ..) fun f hf => by
        obtain ⟨_, hf⟩ := mem_spawn? hf; exact (spawn_due hs hf).1, hsw]
      simp only [State.asks, hole, due_cons]
      cases hat : op.isAttack with
      | true =>
        have hb : op.isBlow = false := by
          unfold Instr.isAttack at hat; unfold Instr.isBlow; cases h : op.op <;> simp_all
        have : blows todo ≤ 1 := by simpa [hat] using hone
        simp only [Frame.due, (later_blows op _ _ todo).1, hb, Bool.toNat_false, Bool.toNat_true]; split <;> omega
      | false =>
        simp only [Frame.due, (later_blows op _ _ todo).1, resolve_attack s ctx i _ hat, blows, hat]
        cases hb : op.isBlow with
        | false => simp
        | true =>
          have : ctx.attack.isSome = true := by
            cases hat : ctx.attack with
            | some => rfl
            | none =>
              have : rs.holds s ctx op.guard = false := by
                unfold Instr.isBlow at hb
                cases hg : op.guard <;> simp_all [RuleSet.holds, RuleSet.outcomeOf]
              rw [need_guarded this fun _ => by
                unfold Instr.isBlow at hb
                cases hg : op.guard <;> simp_all [RuleSet.grazes, RuleSet.outcomeOf]] at hn; cases hn
          simp [this]; omega

/-- From any point where a command is due, whatever is rolled and whoever reacts, there are
never more blows than attack rolls. A creature that is down makes no attack roll, so it deals
no blow either, whatever its earlier rolls were. -/
theorem blow_needs_attack (hrs : rs.WF) (hs : rs.SingleBlows) (h : s.Ready rs)
    (hidle : s.stack = []) {is : List Input} (hr : run rs s is = .ok s') :
    tally rs Instr.isBlow s is ≤ tally rs Instr.isAttack s is := by
  suffices ∀ s : State, s.Ready rs → (∀ f ∈ s.stack, f.single = true) → run rs s is = .ok s' →
      tally rs Instr.isBlow s is ≤ tally rs Instr.isAttack s is + due s.stack by
    simpa [hidle, due] using this s h (by simp [hidle]) hr
  clear hidle hr h
  induction is with
  | nil => intro s _ _ _; simp [tally]
  | cons i is ih =>
    intro s h hsingle hr
    obtain ⟨m, hm, hr⟩ := run_cons_ok.mp hr
    obtain ⟨h₁, h₂⟩ := step_blows hs h hsingle hm
    have := ih m (step_ready hrs h hm) h₂ hr
    simp only [tally, hm]; omega

end Dnd
