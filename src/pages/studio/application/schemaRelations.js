export function findRelationForPair(relations, firstId, secondId) {
  return relations.find((relation) => {
    const direct = relation.sourceModelId === firstId && relation.targetModelId === secondId;
    const reverse = relation.sourceModelId === secondId && relation.targetModelId === firstId;
    return direct || reverse;
  });
}

export function hasAvailableRelationPair(models, relations) {
  for (let source = 0; source < models.length; source += 1) {
    for (let target = source + 1; target < models.length; target += 1) {
      if (!findRelationForPair(relations, models[source].id, models[target].id)) return true;
    }
  }
  return false;
}

export function firstAvailableRelationPair(models, relations) {
  for (let source = 0; source < models.length; source += 1) {
    for (let target = source + 1; target < models.length; target += 1) {
      if (!findRelationForPair(relations, models[source].id, models[target].id)) {
        return [models[source].id, models[target].id];
      }
    }
  }
  return [models[0]?.id ?? "", ""];
}
