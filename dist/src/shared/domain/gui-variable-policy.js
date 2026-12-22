const VARIABLE_DYNAMIC_COLLECTION_PATTERNS = [
    ['World_Calc', 'Factions'],
    ['World_Calc', 'Locations'],
    ['World_Calc', 'Ruins'],
    ['World_Calc', 'Events'],
    ['Mainchar', 'Inventory'],
    ['Mainchar', 'Quests'],
    ['Mainchar', 'Skills'],
    ['Mainchar', 'Talents'],
    ['Mainchar', 'Buffs'],
    ['Mainchar', 'Ailments'],
    ['Mainchar', 'Conditions'],
    ['Mainchar', 'Outfit'],
    ['Mainchar', 'Outfit', '*'],
    ['Mainchar', 'Real_estate', 'Estates'],
    ['Mainchar', 'Real_estate', 'Buildings'],
    ['Mainchar', 'Real_estate', 'Assets'],
    ['Familiar', '*', 'Inventory'],
    ['Familiar', '*', 'Quests'],
    ['Familiar', '*', 'Skills'],
    ['Familiar', '*', 'Talents'],
    ['Familiar', '*', 'Buffs'],
    ['Familiar', '*', 'Ailments'],
    ['Familiar', '*', 'Conditions'],
    ['Familiar', '*', 'MentalStates'],
    ['Familiar', '*', 'InnerThreads'],
    ['Familiar', '*', 'Spells'],
    ['Familiar', '*', 'Outfit'],
    ['Familiar', '*', 'Outfit', '*'],
    ['Narrative', 'GM_Notes', 'Active'],
    ['Narrative', 'GM_Notes', 'Archive'],
    // 1.9: who is here; the retired collections above stay editable for chats not yet upgraded.
    ['Narrative', 'Scene', 'Focus'],
    ['Narrative', 'WorldSim', 'Threads'],
    ['Narrative', 'WorldSim', 'Pressures'],
    ['Narrative', 'WorldSim', 'Archive'],
];
export function isGuiVariableDynamicCollectionPath(path) {
    return VARIABLE_DYNAMIC_COLLECTION_PATTERNS.some(pattern => pattern.length === path.length &&
        pattern.every((segment, index) => segment === '*' || segment === path[index]));
}
export function isGuiVariableCoupledDomainPath(path) {
    return (path.length >= 2 && path[0] === 'Mainchar' && path[1] === 'Equipment')
        || (path.length >= 3 && path[0] === 'Familiar' && path[2] === 'Equipment');
}
//# sourceMappingURL=gui-variable-policy.js.map