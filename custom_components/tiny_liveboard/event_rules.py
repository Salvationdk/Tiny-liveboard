"""Validate EventSwitch rules against caller-provided authorization sets."""
import re

_REQUIRED = {'id', 'enabled', 'entityId', 'toState', 'boardId', 'priority', 'holdMs'}


def validate_rules(rules, allowed_boards, allowed_entities):
    if not isinstance(rules, list) or len(rules) > 256:
        raise ValueError('Invalid event rule list')
    result, seen = [], set()
    for rule in rules:
        if not isinstance(rule, dict) or not _REQUIRED <= rule.keys() or rule.keys() - (_REQUIRED | {'fromState'}):
            raise ValueError('Invalid event rule fields')
        rid = rule['id']
        if not isinstance(rid, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,64}', rid) or rid in seen:
            raise ValueError('Invalid or duplicate rule ID')
        for field, allowed in [('boardId', allowed_boards), ('entityId', allowed_entities)]:
            if not isinstance(rule[field], str) or rule[field] not in allowed:
                raise ValueError('Unauthorized target or entity')
        if type(rule['enabled']) is not bool or type(rule['priority']) is not int or not -100 <= rule['priority'] <= 100:
            raise ValueError('Invalid priority or enabled flag')
        if type(rule['holdMs']) is not int or not 1000 <= rule['holdMs'] <= 3600000:
            raise ValueError('Invalid duration')
        for field in ('toState', 'fromState'):
            if field not in rule or (field == 'fromState' and rule[field] is None):
                continue
            value = rule[field]
            if not isinstance(value, str) or not 1 <= len(value) <= 255 or value in ('unknown', 'unavailable'):
                raise ValueError('Invalid state')
        seen.add(rid)
        result.append(dict(rule))
    return result


def filter_rules(rules, allowed_boards, allowed_entities):
    if not isinstance(rules, list):
        return []
    result, seen = [], set()
    for rule in rules[:256]:
        try:
            item = validate_rules([rule], allowed_boards, allowed_entities)[0]
        except ValueError:
            continue
        if item['id'] not in seen:
            result.append(item)
            seen.add(item['id'])
    return result
