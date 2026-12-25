"""Reproduces the counts of INVENTORY.md and writes batches.json next to this file.

Reads packages/surface/content/*.json of the production repo (argument 1, default
the monorepo root). The batch of a record is the highest batch among the mechanic
tags it contains, plus the hand corrections in OV. Text-only monster entries are classified
by regular expressions. Heuristic: use it to plan and to pick work, not as a rules authority.
"""
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__))
REPO=sys.argv[1] if len(sys.argv)>1 else os.path.join(HERE,'..','..','..')
import json,glob,collections,re
C=REPO+'/packages/surface/content/'
R=[j for j in (json.load(open(f)) for f in sorted(glob.glob(C+'*.json'))) if isinstance(j,dict)]
G={'statBlock':'mon','spell':'sp','class_feature':'cf','magic_item':'it','species_trait':'tr','feat':'ft','mastery':'ma'}
K=collections.defaultdict(lambda:collections.Counter())
def walk(o,acc,key):
    if isinstance(o,dict):
        for t in('kind','family'):
            if isinstance(o.get(t),str): acc.add(o[t]); acc.add(key+':'+o[t])
        for k,v in o.items(): acc.add('@'+k); walk(v,acc,k)
    elif isinstance(o,list):
        for v in o:
            if isinstance(v,str) and len(v)<30: acc.add(key+'='+v)
            walk(v,acc,key)
    elif isinstance(o,str) and len(o)<30: acc.add(key+'='+o)
A=[]
for r in R:
    s=set(); walk(r,s,'ROOT'); A.append((G.get(r['kind'],'oth'),r['id'],s))
    for x in s: K[x][G.get(r['kind'],'oth')]+=1
def n(*xs):
    c=collections.Counter()
    for g,i,s in A:
        if any(x in s for x in xs): c[g]+=1
    return f"{sum(c.values())} ({', '.join(f'{k} {v}' for k,v in c.most_common())})"

# --- mechanic tag -> batch
B={}
def m(b,s):
    for x in s.split(): B[x]=b
# 1 already data (targets, sets of affected creatures are caller choices)
m(1,'''daily damage save_gate save attack_roll half_damage heal_hp concentration modify_roll_numeric grant_resistance modify_ac direct activation passive ongoing_effect apply_conditions take_standard_action bonus_action action standard_action restrict_action_usage scale_attack_count composite once_per_turn modify_damage_numeric add_attack_damage_dice at_will multi_x''')
# 2 new op/field, no new frame
m(2,'''on_caster_spends_action repeat_save_for_condition grant_temp_hp temporary_hit_points grant_condition_immunity condition_immunity grant_damage_immunity modify_ac_set_base modify_ac_set_floor modify_speed grant_speed set_speed set_speed_ratio speed_delta modify_max_hp modify_ability_score set_ability_score decrease_hit_point_maximum_by_damage_taken modify_crit_range suppress_incoming_critical_hit ability_check_gate target_effect_escape_action remove_condition modify_roll_advantage conditional_by_current_hp heal_to_max_hp prevent_hit_point_regain apply_condition apply_condition_if_target_size_at_most suppress_condition_benefit remove_equipment_requirement modify_save_dc block_max_hp_reduction maximize_healing_received spell_damage_roll_ability_modifier class_cantrip_damage_ability_modifier potent_cantrip grant_extra_action cap_attack_action_attacks multiattack martial_arts_self_healing kill_target saving_throw_advantage_against_spell_or_other_magical_effect grapple_x reduce_damage_taken conditional_bonus_damage modify_max_hp suppress_roll_disadvantage deny_opportunity_attack deny_opportunity_attacks decrease_exhaustion choose_effect_mode reduce_by prevent_spellcasting_and_magic_actions spell_slot_healing_modifier spell_slot_healing_caster_recovery magic_action_save_gated_condition magic_action_healing_pool healing_x magic_action_area_save_damage_healing steady_aim save_damage_replacement creature_type_protection creature_type_ward alternate_action_cost bonus_action_delegated_standard_actions choice_table self_restoration resource_exchanges light_extra_attack_damage_ability_modifier ongoing_feature_activation_movement_rider bonus_action_healing_movement_rider damage_type_x feature_augment grant_bonus_action_attack replace_damage_die substitute_ability_for_rolls offer_ability_substitution_for_ability_checks saving_throw_proficiency_grant transfer_weapon_bonus_to_ac grant_expertise grant_proficiency jack_of_all_trades_ability_check_bonus''')
# 3 caller facts attached to a command/roll
m(3,'''attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target grant_cover area_is_difficult_terrain ignore_difficult_terrain area_movement_cost_multiplier area_is_heavily_obscured area_is_lightly_obscured area_is_magical_darkness emit_bright_and_dim_illumination emit_dim_illumination emit_bright_illumination area_emits_dim_light emit_dim_illumination_until_end_of_caster_next_turn see_invisible_and_ethereal grant_sense modify_sense_range force_move push_away push_creature push teleport block_line_of_sight levitate_target jump_movement_replacement jump_replacement hide_action_obscurement_permission creature_space_movement_permission acrobatic_movement forced_reaction_movement caster_directed_movement perception_x area_of_silence attack_roll_defense_choice force_drop_item compelled_dash_away_each_turn move_away_from_source''')
# 4 recurring triggers, duration, forced damage outside a command
m(4,'''on_attached_turn_start on_attached_turn_end on_caster_turn_end on_caster_turn_start start_turn retaliatory_damage repeat_save_counter delayed_save roll_turn_behavior compelled_target_next_turn on_affected_creature_spends_action on_attached_spends_action caster_heal_link share_damage_to_caster caster_shared_resistance on_attached_hit_by_attack_roll on_attached_targeted on_attached_damaged on_effect_starts take_turn_x combat_turn_start_heroic_inspiration end_ongoing_spells choose_action_or_bonus_action_each_turn repeat''')
# 5 decisions after a roll, before damage, resources of monsters
m(5,'''recharge choose_success_on_failed_saving_throw reaction triggered_reaction reaction_roll_or_damage_reduction negate_triggering_spell d20_test_natural_one_reroll failed_saving_throw_reroll reroll_weapon_damage_dice d20_test_die_minimum floor_damage_die_results damage_die_floor failed_ability_check_resource_boost replace_miss_with_hit triggered_replacement prevent_drop_to_0_hp negate_instant_death metamagic_options d20_test_feature_die grant_die_token waste_triggering_spell_or_effect passive_hit_intercept attack_outcome on_hit_trigger brutal_strike cunning_strike cunning_strike_option_grant sneak_x stunning_strike open_hand_technique hunters_prey marked_damage_secondary_target enemy_zero_hit_point_temporary_hit_points feather_fall_mitigation failed_saving_throw heroic_inspiration spell_concentration_damage_protection permit_attack_damage_ability_modifier follow_up_attack opportunity_attack weapon_attack_miss_damage light_property_extra_attack_timing grappler deal_weapon_damage damage_roll_has_duplicate_faces marked_creature_defenses_disclosure ordered_x''')
# 6 zones
m(6,'''on_creature_enters_area on_creature_ends_turn_in_area on_creature_starts_turn_in_area on_area_moves_into_creature_space on_creature_moves_within_area on_creature_starts_turn_within_area on_creature_moves_through_area on_creature_exits_area on_creature_ends_turn_within_distance_of_area emanation_aura emanation_aura_member_grant move_area reposition_attachment area_has_strong_wind ordered_barrier_layers prevent_creature_passage block_magical_targeting_and_aoe suppress_ongoing_magic_effects suppress_magic_items block_projectiles wall_volume suspend_in_area ability_check_to_move_in_area area_section_burns_away on_creature_moves on_spatial_manifestation_moves_within_distance_of_creature on_creature_ends_turn_within_distance_of_spatial_manifestation magic_circle_ward anchored_trigger block_travel''')
# 7 equipment and charges
m(7,'''holding_item wearing_item charge_pool charge_cast consumable_effects consumable_healing grant_weapon_attack_enhancement override_attached_weapon_attack spell_created_held_object object_contact_damage create_object container_storage ammunition weapon_mastery_choice weapon_mastery_property_replacement sacred_weapon natural_weapons lock_object alter_item_kind class_list wearing_armor shield weapon armor weapon_template armor_template shield_template''')
# 8 roster / form
m(8,'''spawned_creature reanimated_creature templated_multi_spawn transform_target transport_exile revive_dead_creature modify_size_category ethereal_phase druid_wild_companion_spell_cast creature_dismiss_x suppress_shape_shifting_while_in_area revert_shape_shift_to_true_form create_illusion create_extradimensional_space''')
STRUCT=set('''none fixed srd-5.2.1 literal walk fly swim climb burrow spell statBlock class_feature magic_item species_trait feat mastery hole target self point touch area timed instantaneous permanent choice sphere cone line cube cylinder emanation executable textOnly some'''.split())
NON=set('''detect create_sensor remote_perception divination_question_answer grant_language_understanding audible locate_kind creature_location_sense object_location_sense water_breathing grant_spell_access grant_spell_free_casts grant_feat grant_language grant_language_choice minutes hours grant_creature_communication'''.split())
G=collections.defaultdict(collections.Counter);un=collections.Counter();ex=collections.defaultdict(list);out={}
for (g,i,s),r in zip(A,R):
    if g=='mon' : continue
    k={x for x in s if not re.search(r'[:=@]',x)}
    hit={x:B[x] for x in k if x in B}
    if g=='sp' and ('castingTime:minutes' in s or 'castingTime:hours' in s) and not (set(hit.values())&{8}): b='N noncombat casting time'
    else:
        core={x:v for x,v in hit.items() if x not in('direct','activation','passive','ongoing_effect','concentration','composite','action','bonus_action','standard_action','once_per_turn','at_will')}
        b=max(core.values()) if core else 'N no battle primitive tag'
        if not core:
            for x in k-STRUCT: un[x]+=1
    out[i]=b; G[g][b]+=1; ex[(g,b)].append(i)

# --- corrections, monsters, output
OV={**{x:2 for x in'remove_curse sorcerous_burst guidance pass_without_trace magic_missile eldritch_blast scorching_ray ice_knife flame_strike meteor_swarm'.split()},**{x:3 for x in 'teleport word_of_recall'.split()},**{x:4 for x in'acid_arrow'.split()},
**{x:6 for x in'arcane_hand moonbeam prismatic_wall control_water'.split()},**{x:7 for x in'true_strike'.split()},**{x:8 for x in'conjure_elemental etherealness plane_shift'.split()},
'spare_the_dying':2,'dancing_lights':3,**{x:'N adjudicated / non-combat' for x in'major_image minor_illusion silent_image seeming animal_messenger enthrall modify_memory suggestion mass_suggestion create_food_and_water thaumaturgy continual_flame arcane_eye rope_trick zone_of_truth earthquake arcane_lock monk_x sequester mislead dream'.split()},
**{x:1 for x in'magic_item_x'.split()},'monk_uncanny_metabolism':5,'barbarian_ability_score_improvement_l4':'N'}
for k,v in OV.items():
    if k in out: out[k]=v
lab=lambda b:b if isinstance(b,int) else 'N'
G=collections.defaultdict(collections.Counter);ids=collections.defaultdict(list)
for r in R:
    if r['kind']=='statBlock': continue
    b=lab(out[r['id']]); G[r['kind']][b]+=1; ids[(r['kind'],b)].append(r['id'])
tot=collections.Counter()
for g,c in G.items(): print(g,sum(c.values()),{k:c[k] for k in[1,2,3,4,5,6,7,8,'N'] if c[k]}); tot+=c
print('tot',dict(tot))
# monsters
P=collections.Counter();T=collections.Counter();ats=collections.Counter();mon=[]
def txt(d,sec,name):
    b={1}
    t=d
    if re.search(r'swallow|engulf|[Gg]rappl|escape DC|Attack Roll|condition|Hit Point maximum|Temporary Hit|Prone|makes? (one|two|three|four|five|six)|regains|Speed|Disadvantage|Advantage|Resistance|Immunity|replace',t): b.add(2)
    if re.search(r'teleport|pull|push|moves? up to|flies|jump|straight|Opportunity Attack|Darkness|sunlight|Dim Light|difficult terrain|ally[^.]*within \d+ feet',t,re.I): b.add(3)
    if re.search(r'at the (start|end) of (each|its|the|their)[^.]*(damage|regain)|takes? [^.]*damage at the (start|end)|(start|end) of (each|its|the) [^.]*turn[^.]*takes|starts its turn[^.]*(damage|save)|ends its turn',t): b.add(4)
    if sec in('reactions','legendary') or 'Recharge' in name or re.search(r"Trigger:|can't take this action again|Failure by|First Failure|drops? to 0|reduced? to 0|dies",t): b.add(5)
    if re.search(r'Emanation[^.]*(until|for|while)|aura',t,re.I): b.add(6)
    if re.search(r'nonmagical (weapon|armor|ammunition)|wearing|carrying',t): b.add(7)
    if re.search(r'shape-shift|summon|splits|new form|rises|becomes a|Ethereal|possess|another plane|demiplane|appears in an',t,re.I): b.add(8)
    return max(b)
for r in R:
    if r['kind']!='statBlock': continue
    s=r['statBlock']; bs=[]
    res={x['ordinal']:x['limit']['kind'] for x in s.get('resources') or []}
    for sec in('actions','bonusActions','reactions'):
        for p in s.get(sec) or []:
            if p['kind']=='textOnly': b=txt(p['description'],sec,p['name']); bs.append(b);P[('text',b)]+=1; continue
            q=p['procedure'];k=q['kind']
            rec=any(res.get(o)=='recharge' for o in p['resourceRefs'].get('ordinals',[]))
            if k=='attack_roll':
                on=[e['kind'] for e in q['onHit']]; key=('dmg x%d'%on.count('damage'),tuple(sorted(set(on)-{'damage'}))); ats[key]+=1
                b=1 if on==['damage'] else 2
            else: b={'multiattack':2,'spellcasting':2,'save':1,'action_option':1}[k]
            if rec: b=5
            bs.append(b);P[(k,b)]+=1
    for p in (s.get('legendaryActions') or {}).get('entries',[]): bs.append(5);P[('legendary',5)]+=1
    for t in s.get('traits') or []:
        if 'effect' in t: b={'choose_success_on_failed_saving_throw':5,'saving_throw_advantage_against_spell_or_other_magical_effect':2,'attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target':3}[t['effect']['kind']]
        else:
            b=txt(t['description'],'trait',t['name'])
            if re.match(r'Amphibious|Water Breathing|Hold Breath|Mimicry|.*Telepath|Illumination|Beast of Burden|.*Restoration|Transparent|Treasure|Siege|Standing Leap|Running Leap|Training|Speak|Limited Amph|Wishes|Iron|Sense|Divine Awareness|Web Walker|Spider Climb|Ice Walk|Freeze|Inscrutable|Ethereal Sight',t['name']): b=0
        T[b]+=1; bs.append(b)
    if s.get('immunities'): bs.append(2)
    mon.append((max(bs) if bs else 1,r['name']))
print('attacks',ats.most_common(12)); 
X=collections.Counter()
for (k,b),v in P.items(): X[b]+=v
print('proc',sum(X.values()),sorted(X.items()),sorted(P.items())); print('traits',sum(T.values()),sorted(T.items()))
C=collections.Counter(m[0] for m in mon); print('monsters complete at batch',sorted(C.items()))
import itertools
cum=0
for b in range(1,9): cum+=C[b]; print(b,cum,end=' ')
for b_,n_ in sorted(mon): ids[('statBlock',b_)].append(n_)
json.dump({f'{k[0]}|{k[1]}':v for k,v in sorted(ids.items(),key=str)},open(os.path.join(HERE,'batches.json'),'w'),indent=1)

