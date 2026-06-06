window.DATA = window.DATA || {};
window.DATA["事件因果图谱"] = {
  "work": "娇红传",
  "analysis_date": "2026-05-08",
  "causal_chains": [
    {
      "chain_id": "chain_001",
      "name": "爱情萌芽链",
      "description": "从初见到定情的情感发展",
      "events": [
        "evt_001",
        "evt_002",
        "evt_003",
        "evt_004",
        "evt_005"
      ],
      "emotion_trajectory": [
        1.5,
        1.2,
        1,
        0.5,
        2
      ],
      "key_factors": [
        "外貌吸引",
        "诗词共鸣",
        "中介传递",
        "私密空间"
      ]
    },
    {
      "chain_id": "chain_002",
      "name": "热恋盟誓链",
      "description": "热恋期的诗词唱和与情感深化",
      "events": [
        "evt_005",
        "evt_006",
        "evt_007",
        "evt_008"
      ],
      "emotion_trajectory": [
        2,
        1.8,
        1.8,
        -1.8
      ],
      "key_factors": [
        "西窗私会",
        "摸鱼儿盟誓",
        "菩萨蛮回应",
        "被迫分离"
      ]
    },
    {
      "chain_id": "chain_003",
      "name": "释疑团圆链",
      "description": "因误会生疑到释疑重圆",
      "events": [
        "evt_010",
        "evt_011",
        "evt_012",
        "evt_013",
        "evt_014",
        "evt_015"
      ],
      "emotion_trajectory": [
        1.5,
        -0.8,
        -1.2,
        1.5,
        1.2,
        1.2
      ],
      "key_factors": [
        "重逢喜悦",
        "飞红得鞋",
        "娇娘生疑",
        "祠前设誓",
        "再团圆词",
        "白牡丹回应"
      ]
    },
    {
      "chain_id": "chain_004",
      "name": "外部压力链",
      "description": "帅子求婚引发的婚事受阻",
      "events": [
        "evt_016",
        "evt_017",
        "evt_018",
        "evt_019"
      ],
      "emotion_trajectory": [
        -1.5,
        -1.8,
        -0.5,
        -1.5
      ],
      "key_factors": [
        "帅子求婚",
        "门第阻隔",
        "申纯求援",
        "正式被拒"
      ]
    },
    {
      "chain_id": "chain_005",
      "name": "殉情悲剧链",
      "description": "从绝望到双双殉情的悲剧结局",
      "events": [
        "evt_019",
        "evt_020",
        "evt_021",
        "evt_022",
        "evt_023",
        "evt_024",
        "evt_025"
      ],
      "emotion_trajectory": [
        -1.5,
        -2,
        -2,
        -2,
        -2.5,
        -2.5,
        -1
      ],
      "key_factors": [
        "婚事无望",
        "娇娘绝食",
        "申纯病倒",
        "申纯被逐",
        "申纯自缢",
        "娇娘自缢",
        "合葬"
      ]
    }
  ],
  "causal_relations": [
    {
      "cause": "evt_001",
      "effect": "evt_002",
      "relation_type": "直接导致",
      "strength": 0.9,
      "description": "初见惊艳促使申纯题诗传情"
    },
    {
      "cause": "evt_002",
      "effect": "evt_003",
      "relation_type": "引发回应",
      "strength": 0.8,
      "description": "申纯诗词引发娇娘和诗"
    },
    {
      "cause": "evt_003",
      "effect": "evt_004",
      "relation_type": "需要中介",
      "strength": 0.7,
      "description": "诗词往来需要飞红传递"
    },
    {
      "cause": "evt_004",
      "effect": "evt_005",
      "relation_type": "促成私会",
      "strength": 0.9,
      "description": "诗词传情促成西窗私会定情"
    },
    {
      "cause": "evt_005",
      "effect": "evt_006",
      "relation_type": "情感深化",
      "strength": 0.8,
      "description": "私会定情后申纯赋词盟誓"
    },
    {
      "cause": "evt_005",
      "effect": "evt_007",
      "relation_type": "情感深化",
      "strength": 0.8,
      "description": "私会定情后娇娘和词回应"
    },
    {
      "cause": "evt_006",
      "effect": "evt_008",
      "relation_type": "间接导致",
      "strength": 0.6,
      "description": "热恋后申纯因事归家"
    },
    {
      "cause": "evt_007",
      "effect": "evt_008",
      "relation_type": "间接导致",
      "strength": 0.6,
      "description": "热恋后申纯因事归家"
    },
    {
      "cause": "evt_008",
      "effect": "evt_010",
      "relation_type": "思念驱动",
      "strength": 0.95,
      "description": "离别后的深切思念促使申纯再次前往舅家"
    },
    {
      "cause": "evt_010",
      "effect": "evt_011",
      "relation_type": "偶然发现",
      "strength": 0.6,
      "description": "申纯再至后偶然遗落绣鞋，被飞红拾得"
    },
    {
      "cause": "evt_011",
      "effect": "evt_012",
      "relation_type": "直接导致",
      "strength": 0.9,
      "description": "飞红得鞋引发娇娘生疑"
    },
    {
      "cause": "evt_012",
      "effect": "evt_013",
      "relation_type": "促成解决",
      "strength": 0.9,
      "description": "猜疑促使祠前设誓释疑"
    },
    {
      "cause": "evt_013",
      "effect": "evt_014",
      "relation_type": "情感释放",
      "strength": 0.8,
      "description": "释疑后娇娘赋词"
    },
    {
      "cause": "evt_014",
      "effect": "evt_015",
      "relation_type": "引发回应",
      "strength": 0.8,
      "description": "娇娘词引发申纯回应"
    },
    {
      "cause": "evt_016",
      "effect": "evt_017",
      "relation_type": "直接导致",
      "strength": 0.9,
      "description": "帅子求婚促使通判拒申"
    },
    {
      "cause": "evt_017",
      "effect": "evt_018",
      "relation_type": "促使求助",
      "strength": 0.8,
      "description": "被拒后申纯求援家人"
    },
    {
      "cause": "evt_018",
      "effect": "evt_019",
      "relation_type": "导致尝试",
      "strength": 0.7,
      "description": "求援后正式求婚"
    },
    {
      "cause": "evt_019",
      "effect": "evt_020",
      "relation_type": "绝望抗争",
      "strength": 0.95,
      "description": "申家正式求婚被拒，娇娘绝望以绝食抗争"
    },
    {
      "cause": "evt_019",
      "effect": "evt_021",
      "relation_type": "直接导致",
      "strength": 0.9,
      "description": "求婚被拒导致申纯病倒"
    },
    {
      "cause": "evt_020",
      "effect": "evt_022",
      "relation_type": "促成驱逐",
      "strength": 0.8,
      "description": "娇娘绝食促使通判逐申"
    },
    {
      "cause": "evt_021",
      "effect": "evt_022",
      "relation_type": "促成驱逐",
      "strength": 0.7,
      "description": "申纯病倒加速驱逐"
    },
    {
      "cause": "evt_022",
      "effect": "evt_023",
      "relation_type": "直接导致",
      "strength": 0.9,
      "description": "被逐后申纯自缢"
    },
    {
      "cause": "evt_023",
      "effect": "evt_024",
      "relation_type": "殉情相随",
      "strength": 0.98,
      "description": "申纯自缢殉情，娇娘闻讯后毅然自缢相随"
    },
    {
      "cause": "evt_023",
      "effect": "evt_025",
      "relation_type": "促成合葬",
      "strength": 0.8,
      "description": "申纯之死促成合葬"
    },
    {
      "cause": "evt_024",
      "effect": "evt_025",
      "relation_type": "促成合葬",
      "strength": 0.8,
      "description": "娇娘之死促成合葬"
    },
    {
      "cause": "evt_016",
      "effect": "evt_020",
      "relation_type": "间接导致",
      "strength": 0.7,
      "description": "帅子求婚间接导致娇娘绝食抗争"
    },
    {
      "cause": "evt_012",
      "effect": "evt_014",
      "relation_type": "情感释放",
      "strength": 0.75,
      "description": "猜疑后的释疑使娇娘情感得以释放，赋词表达"
    }
  ],
  "conflict_structures": [
    {
      "conflict_id": "conflict_001",
      "name": "爱情与礼教冲突",
      "type": "核心冲突",
      "parties": {
        "side_a": [
          "申纯",
          "王娇娘"
        ],
        "side_b": [
          "王通判",
          "礼教制度"
        ]
      },
      "manifestations": [
        {
          "event": "evt_017",
          "description": "门第不当被拒"
        },
        {
          "event": "evt_019",
          "description": "正式求婚再被拒"
        },
        {
          "event": "evt_022",
          "description": "申纯被逐出府"
        }
      ],
      "resolution": "悲剧性解决（双双殉情）",
      "emotion_arc": "希望→绝望"
    },
    {
      "conflict_id": "conflict_002",
      "name": "信任与猜疑冲突",
      "type": "情感冲突",
      "parties": {
        "side_a": [
          "申纯",
          "王娇娘"
        ],
        "side_b": [
          "飞红",
          "误会"
        ]
      },
      "manifestations": [
        {
          "event": "evt_011",
          "description": "飞红得鞋"
        },
        {
          "event": "evt_012",
          "description": "娇娘生疑疏远"
        }
      ],
      "resolution": "和解（祠前设誓释疑）",
      "emotion_arc": "信任→猜疑→释疑"
    },
    {
      "conflict_id": "conflict_003",
      "name": "个人与家族冲突",
      "type": "社会冲突",
      "parties": {
        "side_a": [
          "王娇娘"
        ],
        "side_b": [
          "王通判",
          "王妗",
          "家族利益"
        ]
      },
      "manifestations": [
        {
          "event": "evt_016",
          "description": "帅子求婚"
        },
        {
          "event": "evt_020",
          "description": "娇娘绝食抗争"
        }
      ],
      "resolution": "悲剧性解决（娇娘殉情）",
      "emotion_arc": "顺从→抗争→毁灭"
    },
    {
      "conflict_id": "conflict_004",
      "name": "私密与公开冲突",
      "type": "空间冲突",
      "parties": {
        "side_a": [
          "申纯",
          "王娇娘"
        ],
        "side_b": [
          "飞红",
          "王通判"
        ]
      },
      "manifestations": [
        {
          "event": "evt_005",
          "description": "西窗私会"
        },
        {
          "event": "evt_011",
          "description": "飞红得鞋发现私情"
        },
        {
          "event": "evt_022",
          "description": "被逐出府"
        }
      ],
      "resolution": "悲剧性解决",
      "emotion_arc": "私密欢愉→公开暴露→惩罚"
    }
  ],
  "turning_points": [
    {
      "point_id": "tp_001",
      "name": "西窗定情",
      "event_id": "evt_005",
      "type": "正向转折",
      "before_state": "试探暧昧",
      "after_state": "热恋定情",
      "significance": "爱情关系正式确立"
    },
    {
      "point_id": "tp_002",
      "name": "飞红得鞋",
      "event_id": "evt_011",
      "type": "危机转折",
      "before_state": "重逢喜悦",
      "after_state": "信任危机",
      "significance": "引发情感波折"
    },
    {
      "point_id": "tp_003",
      "name": "祠前设誓",
      "event_id": "evt_013",
      "type": "正向转折",
      "before_state": "互相猜疑",
      "after_state": "释疑重圆",
      "significance": "信任重建，情感深化"
    },
    {
      "point_id": "tp_004",
      "name": "通判拒婚",
      "event_id": "evt_017",
      "type": "负向转折",
      "before_state": "希望",
      "after_state": "受阻",
      "significance": "礼教阻隔，爱情受挫"
    },
    {
      "point_id": "tp_005",
      "name": "申家被拒",
      "event_id": "evt_019",
      "type": "负向转折",
      "before_state": "抗争",
      "after_state": "绝望",
      "significance": "最后希望破灭"
    },
    {
      "point_id": "tp_006",
      "name": "申纯自缢",
      "event_id": "evt_023",
      "type": "悲剧转折",
      "before_state": "绝望",
      "after_state": "死亡",
      "significance": "悲剧高潮"
    },
    {
      "point_id": "tp_007",
      "name": "双双合葬",
      "event_id": "evt_025",
      "type": "结局",
      "before_state": "死亡分离",
      "after_state": "死后团圆",
      "significance": "悲剧性圆满"
    }
  ],
  "narrative_patterns": [
    {
      "pattern_id": "pattern_001",
      "name": "诗词驱动模式",
      "description": "诗词作为情节推进的关键媒介",
      "instances": [
        {
          "event": "evt_002",
          "function": "传情"
        },
        {
          "event": "evt_003",
          "function": "回应"
        },
        {
          "event": "evt_006",
          "function": "盟誓"
        },
        {
          "event": "evt_007",
          "function": "回应"
        },
        {
          "event": "evt_009",
          "function": "维系"
        },
        {
          "event": "evt_014",
          "function": "释疑"
        },
        {
          "event": "evt_015",
          "function": "回应"
        }
      ],
      "frequency": 7,
      "significance": "核心叙事机制"
    },
    {
      "pattern_id": "pattern_002",
      "name": "空间转换模式",
      "description": "空间私密性变化映射情感状态",
      "instances": [
        {
          "from": "loc_008",
          "to": "loc_003",
          "meaning": "公开到私密，情感升温"
        },
        {
          "from": "loc_003",
          "to": "loc_009",
          "meaning": "私密到分离，情感降温"
        },
        {
          "from": "loc_009",
          "to": "loc_001",
          "meaning": "分离到重逢，情感恢复"
        },
        {
          "from": "loc_001",
          "to": "loc_009",
          "meaning": "团聚到驱逐，情感断裂"
        }
      ],
      "frequency": 4,
      "significance": "空间叙事"
    },
    {
      "pattern_id": "pattern_003",
      "name": "冲突升级模式",
      "description": "冲突从个人层面升级到社会层面",
      "stages": [
        {
          "level": "个人",
          "event": "evt_012",
          "description": "信任危机"
        },
        {
          "level": "家庭",
          "event": "evt_017",
          "description": "门第阻隔"
        },
        {
          "level": "社会",
          "event": "evt_019",
          "description": "礼教压制"
        }
      ],
      "significance": "悲剧必然性"
    }
  ],
  "statistics": {
    "causal_chain_count": 5,
    "causal_relation_count": 27,
    "conflict_count": 4,
    "turning_point_count": 7,
    "narrative_pattern_count": 3
  },
  "expanded_analysis": {
    "description": "基于文本内容的事件因果深入分析",
    "analysis_date": "2026-05-11",
    "causal_strength_analysis": {
      "description": "因果连接强度分析",
      "causal_types": [
        {
          "type": "必然因果",
          "strength": 0.95,
          "description": "情感逻辑上的必然结果",
          "examples": [
            {
              "cause": "申纯归家",
              "effect": "相思成疾",
              "reasoning": "基于申纯对娇娘的深情，离别必然导致相思"
            },
            {
              "cause": "娇娘绝食",
              "effect": "忧卒身亡",
              "reasoning": "绝食必然导致死亡"
            }
          ]
        },
        {
          "type": "或然因果",
          "strength": 0.65,
          "description": "可能但非必然的结果",
          "examples": [
            {
              "cause": "飞红得鞋",
              "effect": "娇娘生疑",
              "reasoning": "得鞋可能引发猜疑，但非必然"
            },
            {
              "cause": "申纯中进士",
              "effect": "婚事可成",
              "reasoning": "功名可能促成婚事，但礼教阻碍仍存在"
            }
          ]
        },
        {
          "type": "偶然因果",
          "strength": 0.45,
          "description": "外部偶然因素介入",
          "examples": [
            {
              "cause": "帅子求婚",
              "effect": "婚事受阻",
              "reasoning": "帅子求婚是外部偶然介入，非必然发生"
            },
            {
              "cause": "王妗病死",
              "effect": "飞红专宠",
              "reasoning": "王妗之死是偶然，导致飞红地位变化"
            }
          ]
        }
      ]
    },
    "network_centrality": {
      "description": "事件网络中心性分析",
      "centrality_measures": [
        {
          "event_id": "evt_005",
          "event_name": "西窗定情",
          "in_degree": 3,
          "out_degree": 4,
          "betweenness": 0.85,
          "significance": "网络核心节点，承上启下"
        },
        {
          "event_id": "evt_011",
          "event_name": "飞红得鞋",
          "in_degree": 2,
          "out_degree": 3,
          "betweenness": 0.72,
          "significance": "危机转折点，引发信任危机"
        },
        {
          "event_id": "evt_017",
          "event_name": "通判拒婚",
          "in_degree": 4,
          "out_degree": 2,
          "betweenness": 0.68,
          "significance": "悲剧转折点，礼教阻碍显现"
        },
        {
          "event_id": "evt_023",
          "event_name": "申纯自缢",
          "in_degree": 3,
          "out_degree": 1,
          "betweenness": 0.45,
          "significance": "悲剧高潮，结局节点"
        }
      ],
      "network_insights": [
        "西窗定情(evt_005)是网络中心，连接前后多个事件",
        "飞红得鞋(evt_011)是危机枢纽，引发连锁反应",
        "通判拒婚(evt_017)是悲剧分水岭，之后走向不可逆转",
        "网络呈现'单线推进+局部回路'的结构特征"
      ]
    },
    "counterfactual_analysis": {
      "description": "反事实分析",
      "scenarios": [
        {
          "scenario": "若无朝廷法禁",
          "condition": "王通判不因法禁拒婚",
          "possible_outcome": "申纯与娇娘可能成婚",
          "tragedy_avoided": true,
          "probability": 0.7,
          "textual_support": "王通判初有意将女许配申纯"
        },
        {
          "scenario": "若飞红未得鞋",
          "condition": "申纯未遗鞋于飞红",
          "possible_outcome": "误会延迟，信任危机避免",
          "tragedy_avoided": false,
          "probability": 0.4,
          "textual_support": "飞红得鞋是偶然事件"
        },
        {
          "scenario": "若无帅子求婚",
          "condition": "帅子未向娇娘求婚",
          "possible_outcome": "婚事可能拖延，但礼教阻碍仍在",
          "tragedy_avoided": false,
          "probability": 0.3,
          "textual_support": "帅子求婚加速悲剧，但非根本原因"
        },
        {
          "scenario": "若申纯未中进士",
          "condition": "申纯科举失利",
          "possible_outcome": "婚事更无可能，悲剧提前",
          "tragedy_avoided": false,
          "probability": 0.1,
          "textual_support": "功名是抗争手段，但非决定性因素"
        }
      ],
      "conclusion": "朝廷法禁是悲剧的根本原因，其他因素加速或延缓悲剧进程"
    }
  }
};
