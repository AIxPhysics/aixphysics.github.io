(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))r(i);new MutationObserver(i=>{for(const n of i)if(n.type==="childList")for(const l of n.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&r(l)}).observe(document,{childList:!0,subtree:!0});function a(i){const n={};return i.integrity&&(n.integrity=i.integrity),i.referrerPolicy&&(n.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?n.credentials="include":i.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function r(i){if(i.ep)return;i.ep=!0;const n=a(i);fetch(i.href,n)}})();const J={site:{brand:"AI × PHYSICS",labName:"西安电子科技大学 · 物理智能与智能汽车电子团队",labSubtitle:"Xidian University · AI + Physics Research Initiative",apiBaseUrl:"https://paragraph-focusing-lopez-alert.trycloudflare.com",hero:{eyebrow:"AI + PHYSICS RESEARCH INITIATIVE",titleLine1:"以物理第一性原理",titleLine2:"重塑真实世界感知与智能",description:"我们将电磁光学先验、多体动力学与深度表征学习深度耦合，聚焦车载多模态感知、空地异构协同与具身物理交互，探索可解释、全天候的下一代物理智能。",video4k:"/media/hero/hero-4k.mp4",video1080p:"/media/hero/hero-1080p.mp4",poster:"/media/hero/hero-poster.jpg",telemetry:[{label:"CORE PARADIGM",value:"Physics-Informed AI"},{label:"DOMAINS",value:"Vehicle · UAV · Embodied"},{label:"STREAM",value:"3840 × 2160 UHD"}]},pillars:[{id:"01",code:"MULTI-MODAL SENSING",title:"车载传感器多模态感知",subtitle:"光学与电磁波先验驱动的全天候环境理解",description:"融合固态激光雷达、4D 毫米波成像雷达、高动态环视相机与红外热成像，引入散射与传播物理模型，攻克雨雾雪、强眩光及高速遮挡等极端边缘场景下的三维高精感知。",tags:["LiDAR + 4D Radar","物理退化建模","全天候 3D 占据网络"]},{id:"02",code:"UAV-UGV COOPERATION",title:"UAV 与车空地联合感知",subtitle:"突破单车视距盲区的异构跨域协同",description:"构建高空无人机（UAV）广域鸟瞰视场与地面智能车（UGV）近场高精视场的跨视角几何-语义对齐机制，实现低通信带宽约束下的时空同步、盲区穿透感知与协同轨迹规划。",tags:["跨视角特征对齐","超视距协同感知","空地动态拓扑建图"]},{id:"03",code:"EMBODIED INTELLIGENCE",title:"物理内嵌具身智能",subtitle:"连接三维物理规律与闭环灵巧行动",description:"将刚柔体接触力学、运动学约束与三维物理世界模型相结合，赋予移动操作机器人对真实物理材质、惯性与力交互的直觉理解，实现非结构化环境下的泛化操作与自主导航。",tags:["三维物理世界模型","力觉-视觉多模态","灵巧交互与移动操作"]}],joinUs:{title:"诚邀对物理与智能交叉充满热忱的同行者",description:"课题组常年招收具有自动化、车辆工程、计算机视觉、物理、电子信息及机器人学背景的博士后、博士生、硕士生与本科科研实习生。",email:"jiangwen@mail.xidian.edu.cn",address:"西安电子科技大学（西安本部科技楼 / 杭州研究院）",github:"https://github.com/AIxPhysics/aixphysics.github.io"}},resources:[{id:"01-autonomous-vehicle",fileName:"01-autonomous-vehicle.md",order:1,featured:!0,code:"INFRA // 01",title:"全尺寸车载多模态感知实验平台",category:"智能驾驶移动实验终端",specs:"128 线激光雷达 × 3 · 4D 成像毫米波 · 8MP 环视阵列 · 车规级微秒同步域控",image:"/media/resources/res-vehicle.jpg",bodyRaw:"自主集成的多传感器硬同步实验车平台，具备硬件级 PTP/gPTP 亚微秒级时空标定能力，支持城市复杂道路、夜间逆光及恶劣气象条件下的高帧率原始波形与点云数据采集及实车闭环验证。",bodyHtml:"<p>自主集成的多传感器硬同步实验车平台，具备硬件级 PTP/gPTP 亚微秒级时空标定能力，支持城市复杂道路、夜间逆光及恶劣气象条件下的高帧率原始波形与点云数据采集及实车闭环验证。</p>"},{id:"02-uav-ugv-swarm",fileName:"02-uav-ugv-swarm.md",order:2,featured:!1,code:"INFRA // 02",title:"UAV–UGV 空地一体化协同感知矩阵",category:"异构跨域无人系统",specs:"六旋翼重载科研无人机 · 三轴增稳光电/激光吊舱 · RTK 厘米级差分定位 · 自组网图传",image:"/media/resources/res-uav-ugv.jpg",bodyRaw:"由多架挂载轻量化激光雷达与多光谱吊舱的科研无人机与地面无人车组成的空地协同实验群，支持超视距盲区补全、跨视角实时三维重建与动态目标联合追踪外场实验。",bodyHtml:"<p>由多架挂载轻量化激光雷达与多光谱吊舱的科研无人机与地面无人车组成的空地协同实验群，支持超视距盲区补全、跨视角实时三维重建与动态目标联合追踪外场实验。</p>"},{id:"03-embodied-robotics",fileName:"03-embodied-robotics.md",order:3,featured:!1,code:"INFRA // 03",title:"具身智能与高精度力控交互实验台",category:"机器人与物理交互实验室",specs:"双七自由度力控机械臂 · 全向移动操作底盘 · 12 相机亚毫米级光学动捕阵列",image:"/media/resources/res-embodied.jpg",bodyRaw:"配备亚毫米级光学运动捕捉系统、高分辨率视触觉传感器与双臂移动操作平台，用于验证物理内嵌世界模型在复杂接触操作与灵巧抓取中的泛化性能。",bodyHtml:"<p>配备亚毫米级光学运动捕捉系统、高分辨率视触觉传感器与双臂移动操作平台，用于验证物理内嵌世界模型在复杂接触操作与灵巧抓取中的泛化性能。</p>"},{id:"04-compute-cluster",fileName:"04-compute-cluster.md",order:4,featured:!1,code:"INFRA // 04",title:"AI + 物理多尺度仿真与训练集群",category:"高性能计算基础设施",specs:"多节点高性能 GPU 算力矩阵 · 光线追踪电磁/光学物理引擎 · PB 级高速全闪存储",image:"/media/resources/res-compute.jpg",bodyRaw:"专为大规模多模态自动驾驶数据集训练与高保真物理传感器仿真（电磁散射、光线追踪与可微物理引擎）构建的本地高速计算集群。",bodyHtml:"<p>专为大规模多模态自动驾驶数据集训练与高保真物理传感器仿真（电磁散射、光线追踪与可微物理引擎）构建的本地高速计算集群。</p>"}],moments:[{id:"01-field-test",fileName:"01-field-test.md",order:1,date:"2026.10",location:"智能网联封闭试验场",tag:"FIELD TEST",title:"空地协同感知系统秋季外场联调",image:"/media/moments/mom-fieldtest.jpg",bodyRaw:"课题组感知与控制小组赴外场开展连续三天的无人机-智能车异构时空同步与超视距盲区感知实测，在晨雾与逆光条件下完成全链路闭环验证。",bodyHtml:"<p>课题组感知与控制小组赴外场开展连续三天的无人机-智能车异构时空同步与超视距盲区感知实测，在晨雾与逆光条件下完成全链路闭环验证。</p>"},{id:"02-conference-poster",fileName:"02-conference-poster.md",order:2,date:"2026.06",location:"国际学术会议现场",tag:"CONFERENCE",title:"多模态物理感知成果于顶会现场展示交流",image:"/media/moments/mom-conference.jpg",bodyRaw:"课题组成员携全天候 4D 毫米波与激光雷达物理退化建模最新研究成果赴国际顶会做口头报告与 Poster 展示，与全球同行深入探讨物理先验智能。",bodyHtml:"<p>课题组成员携全天候 4D 毫米波与激光雷达物理退化建模最新研究成果赴国际顶会做口头报告与 Poster 展示，与全球同行深入探讨物理先验智能。</p>"},{id:"03-seminar-night",fileName:"03-seminar-night.md",order:3,date:"2026.09",location:"交叉学科楼 408 研讨室",tag:"SEMINAR",title:"周五「物理先验与三维世界模型」手推公式沙龙",image:"/media/moments/mom-seminar.jpg",bodyRaw:"每周五下午固定的无 PPT 自由白板研讨传统——一杯手冲咖啡、一面写满偏微分方程与李代数流形推导的玻璃白板，碰撞跨学科灵感。",bodyHtml:"<p>每周五下午固定的无 PPT 自由白板研讨传统——一杯手冲咖啡、一面写满偏微分方程与李代数流形推导的玻璃白板，碰撞跨学科灵感。</p>"},{id:"04-autumn-retreat",fileName:"04-autumn-retreat.md",order:4,date:"2026.11",location:"西山国家森林步道",tag:"RETREAT",title:"金秋山脊徒步与户外露营团建",image:"/media/moments/mom-retreat.jpg",bodyRaw:"暂别实验室的激光点云与训练日志，全组师生背上行囊走进秋日山林，在山脊清风与篝火夜话中充电蓄力。",bodyHtml:"<p>暂别实验室的激光点云与训练日志，全组师生背上行囊走进秋日山林，在山脊清风与篝火夜话中充电蓄力。</p>"}],members:[{id:"01-jiang-wen",fileName:"01-jiang-wen.md",order:1,name:"姜文",nameEn:"Wen Jiang",role:"pi",title:"西安电子科技大学“华山学者”领军教授 · 博士生导师 · 西电杭州研究院执行院长 · 浙江省智能汽车电子概念验证中心主任",avatar:"jiang-wen-editorial.jpg",research:"AI × Physics 物理智能 · 智能汽车电子与多模态感知 · 复杂空间物理场调控与测量",motto:"以物理第一性原理夯实智能感知底座，推动原创理论在智能汽车与自主无人系统中落地生根。",email:"jiangwen@mail.xidian.edu.cn",scholar:"https://scholar.google.com/scholar?q=Wen+Jiang+Xidian+University",website:"https://faculty.xidian.edu.cn/JW1/zh_CN/index.htm",highlights:["国家级领军人才 · 国家级青年人才","全国“新时代青年先锋奖”（2025）","陕西青年五四奖章（2024）","“强国青年科学家”提名（2023）","中国电子学会优秀科技工作者"],bodyRaw:`长期深耕**物理驱动人工智能（AI × Physics）、智能汽车电子、多模态车载物理感知及复杂空间物理场调控与测量**等前沿交叉方向，致力于将底层电磁与多物理场先验机理深度融入车载多模态感知、空地异构协同与自主智能系统。主持科技部国家重点研发计划、国家自然科学基金等重要科研项目 **100 余项**（累计合同金额超 **2 亿元**、创造经济效益超 **6 亿元**）；发表高水平学术论文 **200 余篇**（含 *Nature Communications* 及多篇 ESI 高被引论文），申请国家发明专利 **100 余件**，出版学术专著/译著 **3 部**。相关成果成功突破多项关键核心技术瓶颈，广泛应用于智能网联汽车、重点空天平台及第 19 届杭州亚运会主场馆空间安全数字孪生保障，并受邀参展世界雷达博览会与中国国际航空航天博览会。

### 代表性科技奖励（第一完成人）

- **2022 年度陕西省科学技术进步奖二等奖**：《面向移动通信的高性能天线关键技术与应用》（第一完成人）
- **2020 年度陕西省科学技术进步奖二等奖**：《天线综合散射特性调控技术》（第一完成人）
- **2021 年度陕西省电子学会科学技术奖（科技进步类）一等奖**：《无线移动终端天线关键技术研究》（第一完成人）

### 代表性学术论文（Selected Publications）

- Y. Gao, T. Liu, T. Hong, Y. Fang, **W. Jiang**\\*, and X. Zhang\\*, "Subwavelength dielectric waveguide for efficient travelling-wave magnetic resonance imaging," *Nature Communications*, vol. 15, art. no. 2298, Mar. 2024. [DOI ↗](https://doi.org/10.1038/s41467-024-46638-5)
- B. Yang, J. Shi, P. Wang, Z. Yang, J. Ge, **W. Jiang**\\*, and T. Hong\\*, "An Antenna Array Fault Diagnosis Method: RSNN Detection Based on Quasi-Far-Field Measurements," *IEEE Transactions on Microwave Theory and Techniques*, vol. 74, no. 10, pp. 9112–9122, 2026. [DOI ↗](https://doi.org/10.1109/TMTT.2026.3722847)
- Z. Yang, Y. Gao, W. Hu, and **W. Jiang**\\*, "Design of Wideband Wide-Angle Low-RCS Quasi-Conformal Array Based on Unit Equivalent Reactance Regulation and Arrangement Optimization," *IEEE Transactions on Antennas and Propagation*, vol. 74, no. 3, pp. 2881–2886, Mar. 2026. [DOI ↗](https://doi.org/10.1109/TAP.2025.3638832)
- Y. Xi, **W. Jiang**\\*, K. Wei, T. Hong, and S. Gong, "An Optically Transparent Hybrid Mechanism Metasurface for Wideband, Wide-Angle and Omnidirectional Scattering Suppression," *IEEE Transactions on Antennas and Propagation*, vol. 71, no. 1, pp. 422–432, Jan. 2023. [DOI ↗](https://doi.org/10.1109/TAP.2022.3217883)
- T. Hong, S. Guo, **W. Jiang**\\*, and S. Gong, "Highly Selective Frequency Selective Surface With Ultrawideband Rejection," *IEEE Transactions on Antennas and Propagation*, vol. 70, no. 5, pp. 3459–3468, May 2022. [DOI ↗](https://doi.org/10.1109/TAP.2021.3137453)
- T. Hong, Z. Zhao, **W. Jiang**, S. Xia, Y. Liu, and S. Gong, "Dual-Band SIW Cavity-Backed Slot Array Using TM020 and TM120 Modes for 5G Applications," *IEEE Transactions on Antennas and Propagation*, vol. 67, no. 5, pp. 3490–3495, May 2019. [DOI ↗](https://doi.org/10.1109/TAP.2019.2900394)
- S. Sun, **W. Jiang**\\*, S. Gong, and T. Hong, "Reconfigurable Linear-to-Linear Polarization Conversion Metasurface Based on PIN Diodes," *IEEE Antennas and Wireless Propagation Letters*, vol. 17, no. 9, pp. 1722–1726, Sept. 2018. [DOI ↗](https://doi.org/10.1109/LAWP.2018.2864797)
- **W. Jiang**, Y. Liu, S. Gong, and T. Hong, "Application of Bionics in Antenna Radar Cross Section Reduction," *IEEE Antennas and Wireless Propagation Letters*, vol. 8, pp. 1275–1278, 2009. [DOI ↗](https://doi.org/10.1109/LAWP.2009.2037168)

### 学术与社会兼职

兼任天线与微波技术国家级重点实验室副主任、电磁信息控制与效应全国重点实验室学术委员会委员、中国电子学会理事及青年工作委员会委员、陕西省电子学会常务理事兼秘书长、陕西省青年科技工作者协会副主席、长三角 G60 科创走廊重大科创平台联盟副理事长兼秘书长等职。`,bodyHtml:`<p>长期深耕<strong>物理驱动人工智能（AI × Physics）、智能汽车电子、多模态车载物理感知及复杂空间物理场调控与测量</strong>等前沿交叉方向，致力于将底层电磁与多物理场先验机理深度融入车载多模态感知、空地异构协同与自主智能系统。主持科技部国家重点研发计划、国家自然科学基金等重要科研项目 <strong>100 余项</strong>（累计合同金额超 <strong>2 亿元</strong>、创造经济效益超 <strong>6 亿元</strong>）；发表高水平学术论文 <strong>200 余篇</strong>（含 <em>Nature Communications</em> 及多篇 ESI 高被引论文），申请国家发明专利 <strong>100 余件</strong>，出版学术专著/译著 <strong>3 部</strong>。相关成果成功突破多项关键核心技术瓶颈，广泛应用于智能网联汽车、重点空天平台及第 19 届杭州亚运会主场馆空间安全数字孪生保障，并受邀参展世界雷达博览会与中国国际航空航天博览会。</p>
<h3>代表性科技奖励（第一完成人）</h3>
<ul>
<li><strong>2022 年度陕西省科学技术进步奖二等奖</strong>：《面向移动通信的高性能天线关键技术与应用》（第一完成人）</li>
<li><strong>2020 年度陕西省科学技术进步奖二等奖</strong>：《天线综合散射特性调控技术》（第一完成人）</li>
<li><strong>2021 年度陕西省电子学会科学技术奖（科技进步类）一等奖</strong>：《无线移动终端天线关键技术研究》（第一完成人）</li>
</ul>
<h3>代表性学术论文（Selected Publications）</h3>
<ul>
<li>Y. Gao, T. Liu, T. Hong, Y. Fang, <strong>W. Jiang</strong>&#42;, and X. Zhang&#42;, &quot;Subwavelength dielectric waveguide for efficient travelling-wave magnetic resonance imaging,&quot; <em>Nature Communications</em>, vol. 15, art. no. 2298, Mar. 2024. <a href="https://doi.org/10.1038/s41467-024-46638-5" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>B. Yang, J. Shi, P. Wang, Z. Yang, J. Ge, <strong>W. Jiang</strong>&#42;, and T. Hong&#42;, &quot;An Antenna Array Fault Diagnosis Method: RSNN Detection Based on Quasi-Far-Field Measurements,&quot; <em>IEEE Transactions on Microwave Theory and Techniques</em>, vol. 74, no. 10, pp. 9112–9122, 2026. <a href="https://doi.org/10.1109/TMTT.2026.3722847" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>Z. Yang, Y. Gao, W. Hu, and <strong>W. Jiang</strong>&#42;, &quot;Design of Wideband Wide-Angle Low-RCS Quasi-Conformal Array Based on Unit Equivalent Reactance Regulation and Arrangement Optimization,&quot; <em>IEEE Transactions on Antennas and Propagation</em>, vol. 74, no. 3, pp. 2881–2886, Mar. 2026. <a href="https://doi.org/10.1109/TAP.2025.3638832" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>Y. Xi, <strong>W. Jiang</strong>&#42;, K. Wei, T. Hong, and S. Gong, &quot;An Optically Transparent Hybrid Mechanism Metasurface for Wideband, Wide-Angle and Omnidirectional Scattering Suppression,&quot; <em>IEEE Transactions on Antennas and Propagation</em>, vol. 71, no. 1, pp. 422–432, Jan. 2023. <a href="https://doi.org/10.1109/TAP.2022.3217883" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>T. Hong, S. Guo, <strong>W. Jiang</strong>&#42;, and S. Gong, &quot;Highly Selective Frequency Selective Surface With Ultrawideband Rejection,&quot; <em>IEEE Transactions on Antennas and Propagation</em>, vol. 70, no. 5, pp. 3459–3468, May 2022. <a href="https://doi.org/10.1109/TAP.2021.3137453" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>T. Hong, Z. Zhao, <strong>W. Jiang</strong>, S. Xia, Y. Liu, and S. Gong, &quot;Dual-Band SIW Cavity-Backed Slot Array Using TM020 and TM120 Modes for 5G Applications,&quot; <em>IEEE Transactions on Antennas and Propagation</em>, vol. 67, no. 5, pp. 3490–3495, May 2019. <a href="https://doi.org/10.1109/TAP.2019.2900394" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li>S. Sun, <strong>W. Jiang</strong>&#42;, S. Gong, and T. Hong, &quot;Reconfigurable Linear-to-Linear Polarization Conversion Metasurface Based on PIN Diodes,&quot; <em>IEEE Antennas and Wireless Propagation Letters</em>, vol. 17, no. 9, pp. 1722–1726, Sept. 2018. <a href="https://doi.org/10.1109/LAWP.2018.2864797" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
<li><strong>W. Jiang</strong>, Y. Liu, S. Gong, and T. Hong, &quot;Application of Bionics in Antenna Radar Cross Section Reduction,&quot; <em>IEEE Antennas and Wireless Propagation Letters</em>, vol. 8, pp. 1275–1278, 2009. <a href="https://doi.org/10.1109/LAWP.2009.2037168" target="_blank" rel="noopener noreferrer">DOI ↗</a></li>
</ul>
<h3>学术与社会兼职</h3>
<p>兼任天线与微波技术国家级重点实验室副主任、电磁信息控制与效应全国重点实验室学术委员会委员、中国电子学会理事及青年工作委员会委员、陕西省电子学会常务理事兼秘书长、陕西省青年科技工作者协会副主席、长三角 G60 科创走廊重大科创平台联盟副理事长兼秘书长等职。</p>`,avatarUrl:"/avatars/jiang-wen-editorial.jpg?v=1798620267774",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"02-yang-zeqian",fileName:"02-yang-zeqian.md",order:2,name:"杨泽芊",nameEn:"Zeqian Yang",role:"copi",title:"全职博士后研究员 · 青年导师（汽车电子研究所）",avatar:"yang-zeqian.jpg",altAvatar:"yang-zeqian-candid.jpg",research:"AI × Physics 物理场建模 · 智能超材料（Metamaterials）感知调控",motto:"以人工微结构超材料重塑物理波前，为智能感知注入底层物理自由度。",email:"zeqianyang1997@163.com",highlights:["西安电子科技大学博士 · 汽车电子研究所全职博士后","以第一作者身份在高水平期刊与国际会议发表学术论文 8 篇"],bodyRaw:`杨泽芊，博士毕业于**西安电子科技大学**，现任汽车电子研究所姜文教授 **AI × Physics** 团队全职博士后研究员、核心青年导师。

### 研究定位与学术成果

围绕 **AI × Physics** 核心交叉范式，主要从事**智能超材料（Metamaterials）理论与应用、复杂物理波前散射机理建模及车载智能感知前端物理场协同调控**研究，探索通过可编程人工超结构从物理源头增强多模态环境感知能力。

目前已以**第一作者身份发表高水平学术论文 8 篇**，并作为核心骨干承担团队在智能汽车电子与物理内嵌感知方向的多项前沿科研攻关课题。`,bodyHtml:`<p>杨泽芊，博士毕业于<strong>西安电子科技大学</strong>，现任汽车电子研究所姜文教授 <strong>AI × Physics</strong> 团队全职博士后研究员、核心青年导师。</p>
<h3>研究定位与学术成果</h3>
<p>围绕 <strong>AI × Physics</strong> 核心交叉范式，主要从事<strong>智能超材料（Metamaterials）理论与应用、复杂物理波前散射机理建模及车载智能感知前端物理场协同调控</strong>研究，探索通过可编程人工超结构从物理源头增强多模态环境感知能力。</p>
<p>目前已以<strong>第一作者身份发表高水平学术论文 8 篇</strong>，并作为核心骨干承担团队在智能汽车电子与物理内嵌感知方向的多项前沿科研攻关课题。</p>`,avatarUrl:"/avatars/yang-zeqian.jpg?v=1798620267776",altAvatarUrl:"/avatars/yang-zeqian-candid.jpg?v=1798620267775",extraAvatarUrls:["/avatars/yang-zeqian-candid.jpg?v=1798620267775"],portraitVariants:[]},{id:"03-ge-jiangcheng",fileName:"03-ge-jiangcheng.md",order:3,name:"葛江诚",nameEn:"Jiangcheng Ge",role:"copi",title:"全职博士后研究员 · 青年导师（汽车电子研究所）",avatar:"ge-jiangcheng.jpg",research:"新型智能传感器功能材料 · 频选感知介质与物理场抗干扰设计",motto:"从新型传感器功能材料与波场交互出发，突破复杂环境下智能感知的信噪比极限。",email:"gejc04@outlook.com",highlights:["西安电子科技大学博士 · 汽车电子研究所全职博士后","近五年发表论文 9 篇 · 申请/授权国家发明专利 8 项","荣获 IEEE iWAT 2024 国际会议优秀论文荣誉提名奖"],bodyRaw:`葛江诚，博士毕业于**西安电子科技大学**，现任汽车电子研究所姜文教授 **AI × Physics** 团队全职博士后研究员、核心青年导师。

### 研究定位与学术成果

面向智能网联汽车与 **AI × Physics** 硬件感知底座，重点开展**新型车载传感器功能材料、频率选择感知表面及高性能多物理场吸波与抗干扰介质**研究，致力于提升复杂电磁与恶劣物理工况下智能传感器的探测纯度与鲁棒性。

**近五年累计发表高水平学术论文 9 篇，申请及授权国家发明专利 8 项，曾荣获 IEEE iWAT 2024 国际学术会议优秀论文荣誉提名奖（Honorable Mention Award）**。`,bodyHtml:`<p>葛江诚，博士毕业于<strong>西安电子科技大学</strong>，现任汽车电子研究所姜文教授 <strong>AI × Physics</strong> 团队全职博士后研究员、核心青年导师。</p>
<h3>研究定位与学术成果</h3>
<p>面向智能网联汽车与 <strong>AI × Physics</strong> 硬件感知底座，重点开展<strong>新型车载传感器功能材料、频率选择感知表面及高性能多物理场吸波与抗干扰介质</strong>研究，致力于提升复杂电磁与恶劣物理工况下智能传感器的探测纯度与鲁棒性。</p>
<p><strong>近五年累计发表高水平学术论文 9 篇，申请及授权国家发明专利 8 项，曾荣获 IEEE iWAT 2024 国际学术会议优秀论文荣誉提名奖（Honorable Mention Award）</strong>。</p>`,avatarUrl:"/avatars/ge-jiangcheng.jpg?v=1798620267774",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"c206e352-0a8b-44f8-9806-b0bb9d019ab6",fileName:"c206e352-0a8b-44f8-9806-b0bb9d019ab6.md",order:999,name:"冯君睿",nameEn:"Feng Junrui",role:"phd",title:"2024级博士研究生",research:"柔性电子·二维材料·电磁超表面",motto:"",email:"653422540@qq.com",github:"",scholar:"",website:"",isActive:!0,avatar:"4e2191d1-fe66-408f-848d-f610bcbd47fa.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/4e2191d1-fe66-408f-848d-f610bcbd47fa.jpg?v=1798620267771",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"03ea2f7c-08fa-475b-aeb7-e44e7d886096",fileName:"03ea2f7c-08fa-475b-aeb7-e44e7d886096.md",order:999,name:"张子睿",nameEn:"Zirui Zhang",role:"master",title:"2025级硕士研究生",research:"毫米波雷达",motto:"让硬件再次伟大",email:"1393574386@qq.com",github:"",scholar:"",website:"",isActive:!0,avatar:"b30be1d4-8635-4eb2-89dc-15b50be2f032.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/b30be1d4-8635-4eb2-89dc-15b50be2f032.jpg?v=1798620267772",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"6fda742d-b853-4be1-9825-91f53ba39342",fileName:"6fda742d-b853-4be1-9825-91f53ba39342.md",order:999,name:"田宇博",nameEn:"TYB",role:"master",title:"2025级硕士研究生",research:"车载多模态感知",motto:"逸一时，误一世",email:"3156417536@qq.com",github:"",scholar:"",website:"",avatar:"df47d7ca-e3d0-4a6b-bcf4-3c8fdaa293d8.jpg",altAvatar:"",bodyRaw:`车载多模态点云融合抗干扰算法
嵌入式与机器人开发
篮球台球羽毛球`,bodyHtml:"<p>车载多模态点云融合抗干扰算法 嵌入式与机器人开发 篮球台球羽毛球</p>",avatarUrl:"/avatars/df47d7ca-e3d0-4a6b-bcf4-3c8fdaa293d8.jpg?v=1798620267772",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"9471a195-3b63-4b1a-86ca-2c743d35f718",fileName:"9471a195-3b63-4b1a-86ca-2c743d35f718.md",order:999,name:"杨瑞",nameEn:"Louis",role:"master",title:"2025级硕士研究生",research:"车载多模态感知",motto:"",email:"",github:"",scholar:"",website:"",isActive:!0,avatar:"8674c6f6-d1d9-46bc-9686-2a849159513c.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/8674c6f6-d1d9-46bc-9686-2a849159513c.jpg?v=1798620267771",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"fa866d2a-3772-4c49-ae8b-179f8bb62e4d",fileName:"fa866d2a-3772-4c49-ae8b-179f8bb62e4d.md",order:999,name:"黄俊淇",nameEn:"MrJQ",role:"master",title:"2025级硕士研究生",research:"具身智能 集群感知",motto:"让算法理解真实三维物理世界，也用镜头记录山海与晴空",email:"22049200091@stu.xidian.edu.cn",github:"",scholar:"",website:"",extraAvatars:["640e42a5-edf9-4e2e-ad56-52eb97458761.jpg","8420bf1e-26c4-456f-b089-8f454cede515.jpg"],avatar:"4b2de5de-7682-43db-a9c4-b8348b9cfc8f.jpg",altAvatar:"",bodyRaw:`聚焦**无人机空地异构协同、多模态三维感知与自主智能系统**方向，关注从机载多源传感器接入、实时状态估计、多机协同建图到上层智能交互系统的全链路工程落地。

### 研究与关注方向
- **多机协同定位与稠密三维建图**：视觉-惯性里程计（VIO）、跨机回环检测、分布式位姿图优化与实时 TSDF 三维网格重建
- **机载边缘智能与空地感知链路**：激光雷达、可见光相机与惯性测量单元（IMU）多源同步标定、远距低延迟回传及机载实时目标检测
- **智能体工作流与全栈工程实践**：多智能体（Multi-Agent）科研辅助信息检索、传感器硬件联调控制台与地图可视化交互工具开发

### 项目与工程经历
- **空地远距多模态实时感知与联调系统**：基于机载边缘计算平台与挂载激光雷达/可见光载荷构建空地组网链路，实现高清原码流与点云画面低延迟回传、机载端实时目标检测及地面拓扑状态监控
- **双机异构协同规划与联合稠密建图实验**：打通无人机端在线轨迹规划、自主避障控制与地面端双路视觉惯性定位、跨机回环约束优化及连续稠密三维网格重建闭环
- **多模态手持/机载传感器 ROS 2 协同驱动平台**：完成单主机双路视觉-激光雷达传感器底层驱动适配、动态总线设备绑定、外参标定管理与可视化联调工具链搭建
- **智能科研检索与地理空间交互应用开发**：设计实现面向学术脉络梳理的多智能体文献检索筛选系统，以及融合实时地理编码与多维路网规划的交互式地图应用

### 生活与兴趣爱好
科研与代码之外，日常热爱**球类运动、风光纪实摄影与无人机航拍**——在实验室里探索飞行机器人的自主感知与三维空间理解，走到户外则喜欢在球场上挥洒汗水，或操控无人机与相机从高空视角捕捉城市光影、山川肌理与生活瞬间。欢迎随时交流技术，也欢迎约球、约飞！`,bodyHtml:`<p>聚焦<strong>无人机空地异构协同、多模态三维感知与自主智能系统</strong>方向，关注从机载多源传感器接入、实时状态估计、多机协同建图到上层智能交互系统的全链路工程落地。</p>
<h3>研究与关注方向</h3>
<ul>
<li><strong>多机协同定位与稠密三维建图</strong>：视觉-惯性里程计（VIO）、跨机回环检测、分布式位姿图优化与实时 TSDF 三维网格重建</li>
<li><strong>机载边缘智能与空地感知链路</strong>：激光雷达、可见光相机与惯性测量单元（IMU）多源同步标定、远距低延迟回传及机载实时目标检测</li>
<li><strong>智能体工作流与全栈工程实践</strong>：多智能体（Multi-Agent）科研辅助信息检索、传感器硬件联调控制台与地图可视化交互工具开发</li>
</ul>
<h3>项目与工程经历</h3>
<ul>
<li><strong>空地远距多模态实时感知与联调系统</strong>：基于机载边缘计算平台与挂载激光雷达/可见光载荷构建空地组网链路，实现高清原码流与点云画面低延迟回传、机载端实时目标检测及地面拓扑状态监控</li>
<li><strong>双机异构协同规划与联合稠密建图实验</strong>：打通无人机端在线轨迹规划、自主避障控制与地面端双路视觉惯性定位、跨机回环约束优化及连续稠密三维网格重建闭环</li>
<li><strong>多模态手持/机载传感器 ROS 2 协同驱动平台</strong>：完成单主机双路视觉-激光雷达传感器底层驱动适配、动态总线设备绑定、外参标定管理与可视化联调工具链搭建</li>
<li><strong>智能科研检索与地理空间交互应用开发</strong>：设计实现面向学术脉络梳理的多智能体文献检索筛选系统，以及融合实时地理编码与多维路网规划的交互式地图应用</li>
</ul>
<h3>生活与兴趣爱好</h3>
<p>科研与代码之外，日常热爱<strong>球类运动、风光纪实摄影与无人机航拍</strong>——在实验室里探索飞行机器人的自主感知与三维空间理解，走到户外则喜欢在球场上挥洒汗水，或操控无人机与相机从高空视角捕捉城市光影、山川肌理与生活瞬间。欢迎随时交流技术，也欢迎约球、约飞！</p>`,avatarUrl:"/avatars/4b2de5de-7682-43db-a9c4-b8348b9cfc8f.jpg?v=1798620267771",altAvatarUrl:"/avatars/640e42a5-edf9-4e2e-ad56-52eb97458761.jpg?v=1798620267771",extraAvatarUrls:["/avatars/640e42a5-edf9-4e2e-ad56-52eb97458761.jpg?v=1798620267771","/avatars/8420bf1e-26c4-456f-b089-8f454cede515.jpg?v=1798620267771"],portraitVariants:[]},{id:"61733689-29cd-4a3f-a8d7-e7b3d5150794",fileName:"61733689-29cd-4a3f-a8d7-e7b3d5150794.md",order:999,name:"朱旷怡",nameEn:"Kuangyi Zhu",role:"master",title:"2025级硕士研究生",research:"毫米波雷达",motto:"",email:"25241215227@stu.xidian.edu.cn",github:"",scholar:"",website:"",isActive:!0,avatar:"",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"065fb529-2fd6-4c28-b689-d38ad4a2e2cd",fileName:"065fb529-2fd6-4c28-b689-d38ad4a2e2cd.md",order:999,name:"林炜盛",nameEn:"Lin Weisheng",role:"master",title:"2026级硕士研究生",research:"毫米波雷达",motto:"",email:"13868387007@163.com",github:"",scholar:"",website:"",avatar:"3e0e5f44-98df-496c-86c0-286d3f75bed9.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/3e0e5f44-98df-496c-86c0-286d3f75bed9.jpg?v=1798620267771",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"07af90e1-3403-41c0-aeff-f1396ac0fdbf",fileName:"07af90e1-3403-41c0-aeff-f1396ac0fdbf.md",order:999,name:"张逸川",nameEn:"Yichuan Zhang",role:"master",title:"2026级硕士研究生",research:"具身智能",motto:"智能没有终点我们永远有下一帧",email:"swiftesther6@gmail.com",github:"",scholar:"",website:"",extraAvatars:["05d0736b-5098-4b7a-93f3-f19b76d47a6a.jpg","03b3dcf6-3f6e-44f2-9884-e5d770b7f0f8.jpg","8017574a-c07f-4637-8638-1558e2a2fe55.jpg"],avatar:"bd0e097a-878a-4d0f-afa6-df7d4aeccfd0.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/bd0e097a-878a-4d0f-afa6-df7d4aeccfd0.jpg?v=1798620267772",altAvatarUrl:"/avatars/05d0736b-5098-4b7a-93f3-f19b76d47a6a.jpg?v=1798620267771",extraAvatarUrls:["/avatars/05d0736b-5098-4b7a-93f3-f19b76d47a6a.jpg?v=1798620267771","/avatars/03b3dcf6-3f6e-44f2-9884-e5d770b7f0f8.jpg?v=1798620267770","/avatars/8017574a-c07f-4637-8638-1558e2a2fe55.jpg?v=1798620267771"],portraitVariants:[]},{id:"ded47783-5b41-4304-9fc6-dc7a3aa572a2",fileName:"ded47783-5b41-4304-9fc6-dc7a3aa572a2.md",order:999,name:"曹垲伦",nameEn:"klan",role:"master",title:"2026级硕士研究生",research:"车载多模态",motto:"",email:"1660581336@qq.com",github:"",scholar:"",website:"",isActive:!0,avatar:"1ba749ea-27e1-4ba5-8eca-78c3216f96dd.jpg",altAvatar:"",bodyRaw:`研究车载红外可见光相机与激光雷达的3D融合
平时打羽毛球`,bodyHtml:"<p>研究车载红外可见光相机与激光雷达的3D融合 平时打羽毛球</p>",avatarUrl:"/avatars/1ba749ea-27e1-4ba5-8eca-78c3216f96dd.jpg?v=1798620267771",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"e9723d10-7771-43fe-993b-69b9d43873b3",fileName:"e9723d10-7771-43fe-993b-69b9d43873b3.md",order:999,name:"朱梦成",nameEn:"Mengcheng Zhu",role:"master",title:"2026级硕士研究生",research:"车载多模态感知",motto:"",email:"",github:"",scholar:"",website:"",isActive:!0,avatar:"b3e9420e-5f5c-41a3-b657-a5232900565a.jpg",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"/avatars/b3e9420e-5f5c-41a3-b657-a5232900565a.jpg?v=1798620267772",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]},{id:"3b5d8284-d025-4792-87a8-9c219b6c759f",fileName:"3b5d8284-d025-4792-87a8-9c219b6c759f.md",order:999,name:"王冰",nameEn:"Ice King",role:"master",title:"2026级硕士研究生",research:"",motto:"",email:"19508696072@163.com",github:"",scholar:"",website:"",avatar:"",altAvatar:"",bodyRaw:"",bodyHtml:"",avatarUrl:"",altAvatarUrl:"",extraAvatarUrls:[],portraitVariants:[]}],updatedAt:1798620275708};let B=J,R="all",Q=!1,ae="",ee=!1,te=0,ye=0,de=0,Ee=0,T="create",P="";const F=5,D=840;let I={sourceDataUri:"",croppedDataUri:"",existingUrl:"",zoom:1,panX:0,panY:0,rotation:0},x=[],M={type:"cover",index:-1},U=null,C=0;const re="ai_physics_submission_draft_v2",$e="ai_physics_cached_members_v1",Ue="ai_physics_runtime_api_base",Ne="https://raw.githubusercontent.com/AIxPhysics/aixphysics.github.io/main/01-content/site.json";let X="";try{X=sessionStorage.getItem(Ue)||""}catch{X=""}const me={},V={},we=new Map,Te=Object.fromEntries((J.members||[]).map(t=>[t.id,t])),Ae={pi:0,copi:1,postdoc:2,phd:3,master:4,undergrad:5,alumni:6},He=[["五",5],["四",4],["三",3],["二",2],["一",1]];function ke(t){const e=String(t||"").trim();if(!e)return 9999;const a=e.match(new RegExp("(?<!\\d)((?:19|20)\\d{2})(?!\\d)"));if(a)return Number(a[1]);const r=e.match(new RegExp("(?<!\\d)(\\d{2})\\s*[级届]"));if(r)return 2e3+Number(r[1]);for(const[i,n]of He)if(new RegExp(`[博研硕本大]\\s*${i}`).test(e))return 3e3-n;return 9999}function ge(t,e){const a=typeof t.order=="number"?t.order:999,r=typeof e.order=="number"?e.order:999;if(a!==r)return a-r;const i=Ae[t.role]??99,n=Ae[e.role]??99;if(i!==n)return i-n;const l=ke(t.title),u=ke(e.title);if(l!==u)return l-u;const c=t.avatarUrl?0:1,p=e.avatarUrl?0:1;return c!==p?c-p:String(t.id).localeCompare(String(e.id))}try{const t=localStorage.getItem($e);if(t){const e=JSON.parse(t);if(Array.isArray(e==null?void 0:e.members)&&e.members.length>0){const a=new Set(e.members.map(i=>i.id)),r=e.members.map(i=>{const n=Te[i.id];return n?n.role==="pi"?n:{...i,email:i.email||n.email||"",avatarUrl:n.avatarUrl||i.avatarUrl||"",altAvatarUrl:n.altAvatarUrl||i.altAvatarUrl||"",extraAvatarUrls:Array.isArray(n.extraAvatarUrls)&&n.extraAvatarUrls.length>0?n.extraAvatarUrls:i.extraAvatarUrls||[]}:i});if(Number(J.updatedAt||0)>Number(e.updatedAt||0))for(const i of J.members||[])a.has(i.id)||r.push(i);r.sort(ge),B={...J,members:r},te=Number(e.updatedAt||0)}}}catch{}function O(){var r;const e=new URLSearchParams(window.location.search).get("api");if(e)return e.replace(/\/+$/,"");if(window.__LAB_API_BASE__)return String(window.__LAB_API_BASE__).replace(/\/+$/,"");if(X)return X.replace(/\/+$/,"");const a=(r=B==null?void 0:B.site)==null?void 0:r.apiBaseUrl;return a?String(a).trim().replace(/\/+$/,""):""}async function Y(){try{const t=await fetch(`${Ne}?t=${Date.now()}`,{cache:"no-store"});if(!t.ok)return!1;const e=await t.json(),a=String((e==null?void 0:e.apiBaseUrl)||"").trim().replace(/\/+$/,"");if(!a||!/^https?:\/\//i.test(a))return!1;const r=O();X=a;try{sessionStorage.setItem(Ue,a)}catch{}return a!==r}catch{return!1}}function Ie(t){return new Promise(e=>{const a=new FileReader;a.onerror=()=>e(""),a.onload=()=>{const r=new Image;r.onerror=()=>e(typeof a.result=="string"?a.result:""),r.onload=()=>{let{width:n,height:l}=r;if(n>1600||l>1600){const k=Math.min(1600/n,1600/l);n=Math.max(1,Math.round(n*k)),l=Math.max(1,Math.round(l*k))}const u=document.createElement("canvas");u.width=n,u.height=l;const c=u.getContext("2d");if(!c){e("");return}c.drawImage(r,0,0,n,l);const p=t.type==="image/png"?"image/png":"image/jpeg";e(u.toDataURL(p,.92))},r.src=String(a.result||"")},a.readAsDataURL(t)})}function xe(t,e="restored-avatar.jpg"){try{const a=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(t||"");if(!a)return null;const r=a[1],i=window.atob(a[2]),n=new Uint8Array(i.length);for(let l=0;l<i.length;l+=1)n[l]=i.charCodeAt(l);return new File([n],e,{type:r})}catch{return null}}const ie={pi:"课题组负责人 · PI",copi:"青年导师 · Co-PI",postdoc:"博士后研究员",phd:"博士研究生",master:"硕士研究生",undergrad:"本科科研实习",alumni:"毕业校友"},Se=[`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <circle cx="14" cy="50" r="3.5" fill="currentColor"/>
    <path d="M14 50 L54 12 M14 50 L58 38" stroke-dasharray="2.5 2.5"/>
    <path d="M27 50 A13 13 0 0 0 23.2 40.8"/>
    <path d="M38 50 A24 24 0 0 0 31 33"/>
    <path d="M49 50 A35 35 0 0 0 38.8 25.2" stroke-opacity="0.55"/>
    <circle cx="42" cy="27" r="2.5" fill="currentColor"/>
  </svg>`,`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <rect x="28" y="9" width="8" height="4" fill="currentColor"/>
    <path d="M19 11 H45 M22 8 V14 M42 8 V14"/>
    <path d="M32 14 L14 49 H50 Z" stroke-dasharray="2.5 2.5" stroke-opacity="0.65"/>
    <rect x="16" y="46" width="14" height="6"/>
    <path d="M30 49 L54 41 V55 Z" stroke-opacity="0.8"/>
  </svg>`,`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(-26 32 32)" stroke-opacity="0.5"/>
    <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(30 32 32)" stroke-opacity="0.3"/>
    <path d="M17 49 L26 27 L42 21 L50 34" stroke-width="1.5"/>
    <circle cx="17" cy="49" r="3" fill="currentColor"/>
    <circle cx="26" cy="27" r="2.6" fill="#ffffff" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="42" cy="21" r="2.6" fill="#ffffff" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="50" cy="34" r="2.5" fill="currentColor"/>
  </svg>`];function o(t=""){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function L(t=""){if(!t)return"";if(/^(https?:|data:|blob:|mailto:)/i.test(t))return t;const e=String(t).replace(/^\.?\//,""),a="./";return a.endsWith("/")?`${a}${e}`:`${a}/${e}`}function Ce(t="",e=""){return t&&/[\u4e00-\u9fa5]/.test(t)?t.slice(-2):(e||t||"AI").split(/\s+/).map(a=>a[0]).join("").toUpperCase().slice(0,2)}function ne(t){if(!t)return[];const e=Array.isArray(t.extraAvatarUrls)&&t.extraAvatarUrls.length?t.extraAvatarUrls:t.altAvatarUrl?[t.altAvatarUrl]:[],a=[];for(const r of[t.avatarUrl,...e]){if(!r)continue;const i=L(r);i&&!a.includes(i)&&a.push(i)}return a}function W(t,e){return e<=1?"":e===2?t===0?"📷":"↺ 还原":t===0?`📷 1/${e}`:t===e-1?`↺ ${t+1}/${e}`:`📷 ${t+1}/${e}`}function qe(t){if(!t||we.has(t))return;const e=new Image;e.decoding="async",e.src=t,we.set(t,e),typeof e.decode=="function"&&e.decode().catch(()=>{})}async function Le(t){var e;if(!t)return!1;try{if((e=navigator.clipboard)!=null&&e.writeText)return await navigator.clipboard.writeText(t),!0}catch{}try{const a=document.createElement("textarea");a.value=t,a.setAttribute("readonly","true"),a.style.cssText="position:fixed;left:-9999px;top:-9999px;opacity:0",document.body.appendChild(a),a.select();const r=document.execCommand("copy");return a.remove(),r}catch{return!1}}function Be(t,e=""){const a=e||(t.avatarUrl?L(t.avatarUrl):"");return a?`<img src="${o(a)}" alt="${o(t.name)}" decoding="async" />`:`
    <div class="paper-monogram">
      <span class="glyph">${o(Ce(t.name,t.nameEn))}</span>
      <span class="role-tag">${o((t.role||"SCHOLAR").toUpperCase())}</span>
    </div>
  `}function oe(t,e,a=0){return e.length?(e.forEach(r=>qe(r)),e.map((r,i)=>`<img class="reel-img ${i===a?"is-active":""}" data-reel-idx="${i}" src="${o(r)}" alt="${o(t.name)}" decoding="async" />`).join("")):Be(t)}function Me(t){const e=[];return t.email&&e.push(`<button type="button" class="swiss-link" data-copy-email="${o(t.email)}" title="点击复制邮箱到剪贴板">✉ ${o(t.email)} · 点击复制</button>`),t.website&&e.push(`<a class="swiss-link" href="${o(t.website)}" target="_blank" rel="noopener">西电教师主页 ↗</a>`),t.scholar&&e.push(`<a class="swiss-link" href="${o(t.scholar)}" target="_blank" rel="noopener">GOOGLE SCHOLAR ↗</a>`),t.github&&e.push(`<a class="swiss-link" href="${o(t.github)}" target="_blank" rel="noopener">GITHUB ↗</a>`),e.join("")}function Ye(t){const e=Array.isArray(t.portraitVariants)&&t.portraitVariants.length>0?t.portraitVariants:t.avatarUrl?[{label:"官方肖像",url:t.avatarUrl}]:[],a=Math.min(me[t.id]||0,Math.max(e.length-1,0)),r=e[a];return r?(e.forEach(i=>{const n=new Image;n.src=L(i.url)}),`
    <div class="pi-photo-column" data-pi-portrait-root="${o(t.id)}">
      <div class="pi-photo">
        <img
          data-pi-img="${o(t.id)}"
          src="${o(L(r.url))}"
          alt="${o(t.name)}"
        />
        ${e.length>1?`<span class="pi-edition-badge" data-pi-badge="${o(t.id)}">STYLE 0${a+1} // ${o(r.label)}</span>`:""}
      </div>
      ${e.length>1?`
        <div class="pi-style-switcher" role="tablist" aria-label="切换学者肖像风格">
          ${e.map((i,n)=>`
            <button
              class="pi-style-btn ${n===a?"active":""}"
              type="button"
              data-pi-switch="${o(t.id)}"
              data-variant-idx="${n}"
              data-variant-url="${o(L(i.url))}"
              data-variant-label="${o(i.label)}"
            >
              ${o(i.label)}
            </button>
          `).join("")}
        </div>
        <div class="pi-style-hint">
          <span>PORTRAIT EDITIONS</span>
          <span>点击上方按钮可切换肖像风格</span>
        </div>
      `:""}
    </div>
  `):`<div class="pi-photo-column"><div class="pi-photo">${Be(t)}</div></div>`}function _e(t){return R==="all"?t:R==="phd"?t.filter(e=>e.role==="postdoc"||e.role==="phd"):R==="master"?t.filter(e=>e.role==="master"):R==="other"?t.filter(e=>e.role==="undergrad"||e.role==="alumni"):t}function Fe(){const{site:t,resources:e,moments:a,members:r}=B,i=t.hero||{},n=t.pillars||[],l=t.joinUs||{},u=r.filter(s=>s.role==="pi"),c=r.filter(s=>s.role==="copi"),p=r.filter(s=>s.role!=="pi"&&s.role!=="copi").sort(ge),k=_e(p),d=p.filter(s=>s.role==="postdoc"||s.role==="phd").length,b=p.filter(s=>s.role==="master").length,y=p.filter(s=>s.role==="undergrad"||s.role==="alumni").length,S=L(i.poster||"/media/hero/hero-poster.jpg"),m=L(i.video4k||"/media/hero/hero-4k.mp4"),v=L(i.video1080p||"/media/hero/hero-1080p.mp4"),w=["col-7","col-5","col-5","col-7"];return`
    <!-- 自适应双极导航栏：首屏暗调 4K 视频上为通透白字，滚入白底画册后自动切换为宣纸毛玻璃墨字 -->
    <header class="navbar" id="navbar">
      <div class="container nav-inner">
        <a href="#" class="brand-mark">
          <span class="brand-square"></span>
          <span class="brand-title">${o(t.brand||"AI × PHYSICS")}</span>
          <span class="brand-sub">${o(t.labName||"")}</span>
        </a>

        <nav class="nav-links">
          <a href="#focus"><span>01</span>核心方向</a>
          <a href="#resources"><span>02</span>实验设施</a>
          <a href="#moments"><span>03</span>纪实画册</a>
          <a href="#people"><span>04</span>学术团队</a>
        </nav>

        <div class="nav-actions">
          <a class="nav-cta" href="#contact">加入我们</a>
        </div>
      </div>
    </header>

    <!-- 00 // 暗调 4K 电影首屏 -->
    <section class="hero" id="heroSection">
      <div class="hero-media">
        <img class="hero-poster" src="${o(S)}" alt="AI + Physics" />
        <video
          class="hero-video"
          id="heroVideo"
          autoplay
          muted
          loop
          playsinline
          preload="auto"
          poster="${o(S)}"
        >
          <source src="${o(m)}" type="video/mp4" media="(min-width: 769px)" />
          <source src="${o(v)}" type="video/mp4" />
        </video>
        <div class="hero-shade"></div>
      </div>

      <div class="container hero-main">
        <div class="hero-kicker">${o(i.eyebrow||"AI + PHYSICS RESEARCH INITIATIVE")}</div>
        <h1 class="hero-title">
          ${o(i.titleLine1||"")}
          <span>${o(i.titleLine2||"")}</span>
        </h1>
        <p class="hero-desc">${o(i.description||"")}</p>
        <div class="hero-btns">
          <a href="#focus" class="swiss-btn-light">阅读研究体系 ↓</a>
          <a href="#people" class="swiss-btn-outline">访问团队名录</a>
        </div>
      </div>

      <div class="hero-index-strip">
        <div class="container hero-strip-inner">
          <div class="hero-strip-metrics">
            ${(i.telemetry||[]).map(s=>`<span>${o(s.label)}: <strong style="color:#fff">${o(s.value)}</strong></span>`).join("")}
          </div>
          <button class="hero-video-btn" id="videoToggleBtn" type="button">
            ${Q?"▶ PLAY 4K STREAM":"❚❚ PAUSE 4K"}
          </button>
        </div>
      </div>
    </section>

    <!-- 01 // 瑞士建筑细线三联矩阵：三大核心研究方向 -->
    <section class="gallery-section" id="focus">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 01 // FOCUS</div>
          <div>
            <h2 class="swiss-heading">以物理规律锚定智能的边界</h2>
            <p class="swiss-lead">
              从车载全天候多模态成像、无人机与智能车异构视场耦合，到遵循刚柔体接触力学的具身世界模型，我们在第一性原理与大规模表征学习之间架设桥梁。
            </p>
          </div>
        </div>

        <div class="pillars-matrix reveal">
          ${n.map((s,f)=>`
            <article class="matrix-cell">
              <div>
                <div class="matrix-cell-top">
                  <span class="matrix-num">${o(s.id)}.</span>
                  <div class="matrix-svg">${Se[f%Se.length]}</div>
                </div>
                <div class="matrix-code" style="margin-top:26px">${o(s.code)}</div>
                <h3 class="matrix-title">${o(s.title)}</h3>
                <div class="matrix-sub">${o(s.subtitle)}</div>
                <p class="matrix-desc">${o(s.description)}</p>
              </div>
              <div class="matrix-tags">
                ${(s.tags||[]).map(E=>`<span class="matrix-tag">${o(E)}</span>`).join("")}
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    </section>

    <!-- 02 // 美术馆无遮挡展签式画廊：实验室硬件与算力资源 -->
    <section class="gallery-section" id="resources">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 02 // INFRASTRUCTURE</div>
          <div>
            <h2 class="swiss-heading">实验载体与精密算力设施</h2>
            <p class="swiss-lead">
              每一项理论创新均在真实物理载具与受控标定空间中接受闭环检验。点击任意摄影展板可放大检视完整设备参数。
            </p>
          </div>
        </div>

        <div class="exhibit-grid">
          ${e.map((s,f)=>`
            <article
              class="exhibit-item ${w[f%w.length]} reveal"
              data-lightbox-type="resource"
              data-item-id="${o(s.id)}"
            >
              <div class="exhibit-frame">
                <img src="${o(L(s.image))}" alt="${o(s.title)}" loading="lazy" />
              </div>
              <div class="exhibit-plinth">
                <div class="exhibit-meta-row">
                  <span>${o(s.code||`PLATE 0${f+1}`)} — ${o(s.category||"")}</span>
                  <span>点击检视 ↗</span>
                </div>
                <h3 class="exhibit-title">${o(s.title)}</h3>
                <div class="exhibit-specs">${o(s.specs||"")}</div>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    </section>

    <!-- 03 // 错落纪实摄影画册：实验室文化与活动瞬间 -->
    <section class="gallery-section" id="moments" style="background:var(--paper-warm)">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 03 // CHRONICLES</div>
          <div>
            <h2 class="swiss-heading">学术共同体的日常与远行</h2>
            <p class="swiss-lead">
              从清晨试验跑道的传感器联调、国际顶会展厅的思想交锋，到周五白板前手推公式的咖啡香与秋日山脊的清风。
            </p>
          </div>
        </div>

        <div class="essay-grid">
          ${a.map(s=>`
            <article class="essay-card reveal" data-lightbox-type="moment" data-item-id="${o(s.id)}">
              <div class="essay-photo">
                <img src="${o(L(s.image))}" alt="${o(s.title)}" loading="lazy" />
              </div>
              <div class="essay-caption-meta">
                <span>${o(s.date||"")} // ${o(s.tag||"")}</span>
                <span>${o(s.location||"")}</span>
              </div>
              <h3 class="essay-title">${o(s.title)}</h3>
              <p class="essay-text">${o(s.bodyRaw||"")}</p>
            </article>
          `).join("")}
        </div>
      </div>
    </section>

    <!-- 04 // 学术人物特刊：大老板、小老板与自维护成员名录 -->
    <section class="gallery-section" id="people">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 04 // DIRECTORY</div>
          <div>
            <h2 class="swiss-heading">课题组学者与青年研究团队</h2>
            <p class="swiss-lead">
              所有成员档案均通过 <code>01-content/members/</code> 下的独立 Markdown 与自选头像驱动。点击任意学者卡片可展开完整个人主页。
            </p>
          </div>
        </div>

        <!-- 大老板 (PI) -->
        ${u.map(s=>`
          <div class="pi-editorial reveal">
            ${Ye(s)}
            <div>
              <div class="pi-kicker">PRINCIPAL INVESTIGATOR // 课题组负责人</div>
              <h3 class="pi-name">
                ${o(s.name)}
                <small>${o(s.nameEn||"")}</small>
              </h3>
              <div class="pi-pos">${o(s.title||"")}</div>
              ${s.motto?`<blockquote class="pi-quote">“${o(s.motto)}”</blockquote>`:""}
              ${Array.isArray(s.highlights)&&s.highlights.length?`<ul class="pi-badges">${s.highlights.map(f=>`<li>${o(f)}</li>`).join("")}</ul>`:""}
              <div class="pi-prose">${Pe(s.bodyHtml||"")}</div>
              <div class="link-row">${Me(s)}</div>
            </div>
          </div>
        `).join("")}

        <!-- 小老板 (Co-PIs) -->
        ${c.length?`
          <div class="tier-divider">
            <span>POSTDOCTORAL FELLOWS & CO-ADVISORS</span>
            <span>核心青年导师团队</span>
          </div>
          <div class="copi-row">
            ${c.map(s=>{const f=ne(s),E=f.length>1,g=E?(V[s.id]||0)%f.length:0;return`
              <article class="copi-sheet reveal" data-member-id="${o(s.id)}">
                <div
                  class="copi-pic ${E?"has-easter-egg":""}"
                  ${E?`data-cycle-member="${o(s.id)}" title="点击切换生活照 (${g+1}/${f.length})"`:""}
                >
                  ${oe(s,f,g)}
                  ${E?`<span class="easter-egg-dot">${o(W(g,f.length))}</span>`:""}
                </div>
                <div>
                  <h3 class="copi-sheet-name">
                    ${o(s.name)}<span>${o(s.nameEn||"")}</span>
                  </h3>
                  <div class="copi-sheet-role">${o(s.title||"")}</div>
                  <p class="copi-sheet-topic">${o(s.research||"")}</p>
                  ${Array.isArray(s.highlights)&&s.highlights.length?`<ul class="copi-highlights">${s.highlights.map(h=>`<li>${o(h)}</li>`).join("")}</ul>`:""}
                  <div class="copi-foot-actions">
                    <span class="copi-sheet-cta">查看完整成果与简介 ↗</span>
                    ${s.email?`<button type="button" class="copi-mail-link" data-copy-email="${o(s.email)}" title="点击复制邮箱到剪贴板">✉ ${o(s.email)}</button>`:""}
                  </div>
                </div>
              </article>
            `}).join("")}
          </div>
        `:""}

        <!-- 课题组成员网格 -->
        <div class="tier-divider">
          <span>POSTDOCS, GRADUATE RESEARCHERS & ALUMNI</span>
          <span>研究员与研究生名录</span>
        </div>

        <div class="directory-bar">
          <div class="swiss-tabs" id="memberFilters">
            <button class="swiss-tab ${R==="all"?"active":""}" data-filter="all" type="button">
              全部<span class="num">${p.length}</span>
            </button>
            <button class="swiss-tab ${R==="phd"?"active":""}" data-filter="phd" type="button">
              博后 & 博士<span class="num">${d}</span>
            </button>
            <button class="swiss-tab ${R==="master"?"active":""}" data-filter="master" type="button">
              硕士生<span class="num">${b}</span>
            </button>
            <button class="swiss-tab ${R==="other"?"active":""}" data-filter="other" type="button">
              本科 & 校友<span class="num">${y}</span>
            </button>
          </div>

          <button class="kit-trigger-btn" id="openMemberKitBtn" type="button">
            + 成员提交 / 修改个人档案
          </button>
        </div>

        <div class="scholars-grid">
          ${k.map(s=>{const f=ne(s),E=f.length>1,g=E?(V[s.id]||0)%f.length:0;return`
            <article class="scholar-card reveal visible" data-member-id="${o(s.id)}">
              <div
                class="scholar-portrait ${E?"has-easter-egg":""}"
                ${E?`data-cycle-member="${o(s.id)}" title="点击切换照片 (${g+1}/${f.length})"`:""}
              >
                ${oe(s,f,g)}
                ${E?`<span class="easter-egg-dot">${o(W(g,f.length))}</span>`:""}
              </div>
              <div>
                <div class="scholar-meta">${o(s.title||ie[s.role]||"")}</div>
                <h4 class="scholar-name">${o(s.name)}</h4>
              </div>
              <p class="scholar-topic">${o(s.research||s.motto||"")}</p>
            </article>
          `}).join("")}
        </div>
      </div>
    </section>

    <!-- 05 // 瑞士画册风页脚 -->
    <footer class="swiss-footer" id="contact">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="swiss-index">SECTION 05 // CONTACT & ADMISSIONS</div>
            <h2 class="footer-heading">${o(l.title||"")}</h2>
            <p style="color:var(--ink-secondary);font-size:0.94rem;max-width:540px">${o(l.description||"")}</p>
            <button class="copy-mail-box" id="copyEmailBtn" data-email="${o(l.email||"")}" type="button">
              <span>✉ ${o(l.email||"")}</span>
              <span id="copyHint" style="opacity:0.75">点击复制邮箱</span>
            </button>
          </div>

          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;font-size:0.9rem;color:var(--ink-secondary)">
            <div>
              <strong style="color:var(--ink-primary);display:block;margin-bottom:6px">${o(t.brand||"AI × PHYSICS")} — ${o(t.labName||"")}</strong>
              <div>地址：${o(l.address||"")}</div>
            </div>
            ${l.github?`<div><a href="${o(l.github)}" target="_blank" rel="noopener" style="color:var(--swiss-accent);font-family:var(--font-mono);font-size:0.78rem">GITHUB ORGANIZATION / REPOSITORY ↗</a></div>`:""}
          </div>
        </div>

        <div class="colophon">
          <span>© ${new Date().getFullYear()} ${o(t.brand||"AI × PHYSICS")}. ALL RIGHTS RESERVED.</span>
          <span>PHYSICAL INTELLIGENCE & AUTONOMOUS SYSTEMS</span>
        </div>
      </div>
    </footer>

    <!-- 灯箱 -->
    <div class="modal-mask" id="lightboxModal">
      <div class="paper-lightbox" role="dialog" aria-modal="true">
        <div class="paper-lightbox-img-wrap">
          <img id="lightboxImg" src="" alt="" />
        </div>
        <div class="paper-lightbox-foot">
          <div>
            <div id="lightboxMeta" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--swiss-accent);margin-bottom:6px"></div>
            <h3 id="lightboxTitle" style="font-family:var(--font-serif);font-size:1.3rem;margin-bottom:6px"></h3>
            <p id="lightboxDesc" style="color:var(--ink-secondary);font-size:0.9rem;max-width:760px"></p>
          </div>
          <button class="close-square" data-close-modal="lightboxModal" type="button">✕</button>
        </div>
      </div>
    </div>

    <!-- 成员侧滑个人档案页 -->
    <div class="modal-mask drawer-mask" id="memberDrawerModal">
      <aside class="paper-drawer" role="dialog" aria-modal="true">
        <button class="close-square" data-close-modal="memberDrawerModal" type="button">✕</button>
        <div id="memberDrawerBody"></div>
      </aside>
    </div>

    <!-- 成员在线安全提交弹窗（验证码 + 课题组口令校验直推后端待审队列） -->
    <div class="modal-mask" id="memberKitModal">
      <div class="paper-kit" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="swiss-index" style="margin-bottom:6px">ONLINE MEMBER SUBMISSION &amp; UPDATE</div>
            <h3 style="font-family:var(--font-serif);font-size:1.35rem">
              在线提交或修改个人主页档案（管理员审核后上线）
            </h3>
          </div>
          <button class="close-square" data-close-modal="memberKitModal" type="button">✕</button>
        </div>
        <p style="color:var(--ink-secondary);font-size:0.86rem;margin-top:8px">
          新成员可直接填写提交；<strong>已上线的同学请切换至「在已有档案基础上修改」并选择自己的姓名</strong>，系统将自动回填您当前的全部内容，修改局部后输入课题组口令与验证码即可推送更新。
        </p>

        <form class="kit-grid" id="memberKitForm">
          <div class="kit-mode-bar" role="tablist" aria-label="选择提交模式">
            <button type="button" class="kit-mode-btn active" id="kitModeCreateBtn" data-kit-mode="create">
              ✦ 新成员首次提交
            </button>
            <button type="button" class="kit-mode-btn" id="kitModeUpdateBtn" data-kit-mode="update">
              ✎ 在已有档案基础上修改
            </button>
          </div>

          <div class="kit-target-picker" id="kitTargetPicker">
            <label for="kitTargetMemberSelect">选择您的姓名以自动回填现有档案 *</label>
            <select id="kitTargetMemberSelect">
              <option value="">— 请选择您要修改的个人档案 —</option>
              ${p.map(s=>`<option value="${o(s.id)}">${o(s.name)} (${o(s.nameEn||"")}) · ${o(s.title||ie[s.role]||"")}</option>`).join("")}
            </select>
            <span class="kit-target-hint">
              选中后将自动带出您现有的全部文字与当前头像；只需改动需要更新的段落即可（不重新选图则默认保留原头像）。
            </span>
          </div>

          <div class="kit-draft-bar" id="kitDraftBar">
            <span id="kitDraftStatus">✓ 本机草稿实时防丢保护已开启（断网或关闭页面不会丢失已填内容）</span>
            <button type="button" class="kit-secondary-action" id="kitClearDraftBtn">清空草稿</button>
          </div>
          <div class="kit-item">
            <label>中文姓名 *</label>
            <input name="name" required maxlength="40" placeholder="例如：李知行" />
          </div>
          <div class="kit-item">
            <label>英文名 / 拼音 *</label>
            <input name="nameEn" required maxlength="60" placeholder="例如：Zhixing Li" />
          </div>
          <div class="kit-item">
            <label>角色分组 *</label>
            <select name="role">
              <option value="phd">博士研究生 (phd)</option>
              <option value="master" selected>硕士研究生 (master)</option>
              <option value="postdoc">博士后研究员 (postdoc)</option>
              <option value="undergrad">本科科研实习 (undergrad)</option>
              <option value="alumni">毕业校友 (alumni)</option>
            </select>
          </div>
          <div class="kit-item">
            <label>入学年级 / 职称头衔（自动按资历排序）</label>
            <input name="title" maxlength="80" placeholder="例如：2025 级硕士研究生 / 2024 级博士研究生" />
          </div>
          <div class="kit-photo-workbench" id="kitPhotoWorkbench">
            <div class="kit-photo-slots">
              <div class="kit-slot-group">
                <div class="kit-slot-title">
                  <span>① 封面正照 (主页默认展示)</span>
                </div>
                <div class="kit-thumbs-row">
                  <div class="kit-thumb-tile active" id="kitCoverThumbTile" title="点击在下方画布中裁剪调整封面构图">
                    <span style="font-size:0.7rem;color:var(--ink-muted)">待上传</span>
                  </div>
                  <label class="kit-mini-btn" style="cursor:pointer">
                    上传 / 更换封面
                    <input type="file" id="kitAvatarFile" accept="image/jpeg,image/png,image/webp" style="display:none" />
                  </label>
                </div>
              </div>

              <div class="kit-slot-group">
                <div class="kit-slot-title">
                  <span>② 点击切换生活照 / 彩蛋照 (选填，最多 5 张，主页点照片循环切换)</span>
                </div>
                <div class="kit-thumbs-row" id="kitExtraThumbsRow"></div>
                <input type="file" id="kitExtraFilesInput" accept="image/jpeg,image/png,image/webp" multiple style="display:none" />
              </div>
            </div>

            <div class="kit-studio-grid">
              <div class="kit-crop-column">
                <div class="kit-slot-title">
                  <span id="kitCropTargetLabel">✂ 1:1 构图裁剪台（鼠标按住画面拖动移位 · 滚轮或滑块缩放）</span>
                </div>
                <div class="kit-crop-stage" id="kitCropStage">
                  <canvas id="kitCropCanvas" width="840" height="840"></canvas>
                  <div class="kit-crop-grid-overlay"></div>
                  <div class="kit-crop-empty" id="kitCropEmptyHint">上传照片或点击上方缩略图后<br/>可在此自由拖动与缩放裁剪</div>
                </div>
                <div class="kit-crop-controls">
                  <div class="kit-zoom-row">
                    <span>缩放</span>
                    <input type="range" id="kitCropZoom" min="100" max="300" step="2" value="100" />
                    <span id="kitCropZoomVal">100%</span>
                  </div>
                  <div class="kit-mini-btns">
                    <button type="button" class="kit-mini-btn" id="kitCropResetBtn">↺ 居中复原</button>
                    <button type="button" class="kit-mini-btn" id="kitCropRotateBtn">⟳ 旋转 90°</button>
                  </div>
                </div>
              </div>

              <div class="kit-preview-column">
                <div class="kit-slot-title">
                  <span>👁 主页卡片 1:1 实景预览（点击卡片头像可测试切换）</span>
                </div>
                <div class="kit-live-card-shell" id="kitLiveCardPreview"></div>
              </div>
            </div>
          </div>
          <div class="kit-item full">
            <label>研究课题关键词</label>
            <input name="research" maxlength="160" placeholder="例如：车载多模态感知 · 空地异构协同 · 具身智能" />
          </div>
          <div class="kit-item full">
            <label>学术信念 / 一句话签名</label>
            <input name="motto" maxlength="200" placeholder="例如：以物理先验照亮未知视界。" />
          </div>
          <div class="kit-item">
            <label>电子邮箱</label>
            <input name="email" type="email" maxlength="100" placeholder="yourname@stu.xidian.edu.cn" />
          </div>
          <div class="kit-item">
            <label>GitHub / 个人主页链接</label>
            <input name="github" type="url" placeholder="https://github.com/..." />
          </div>
          <div class="kit-item full">
            <label>个人主页正文 (支持 Markdown 标题、列表、加粗与链接)</label>
            <textarea name="body" rows="5" maxlength="5000" placeholder="### 研究方向&#10;- 简述你的研究课题与代表成果...&#10;&#10;### 兴趣爱好&#10;- 平时喜欢运动、摄影或开源项目..."></textarea>
          </div>

          <div class="security-box">
            <div class="kit-item">
              <label>课题组提交口令 (群内获取) *</label>
              <input name="inviteCode" required placeholder="请输入课题组内部口令" autocomplete="off" />
            </div>
            <div class="kit-item">
              <label>图形验证码 (点击图片可刷新) *</label>
              <div class="captcha-row">
                <input name="captchaCode" id="kitCaptchaInput" required placeholder="输入右侧验证码结果" autocomplete="off" style="flex:1" />
                <div class="captcha-img-box" id="kitCaptchaBox" title="点击刷新验证码">加载中...</div>
              </div>
            </div>
          </div>

          <div class="kit-feedback" id="kitFeedbackBox"></div>

          <div class="kit-offline-fallback" id="kitOfflineFallbackBox">
            <h4>⚡ 审核服务器暂时离线或隧道重连中 · 已开启应急保底通道</h4>
            <p>
              您填写的全部内容与头像已安全保存在本机草稿箱中。您可点击下方按钮尝试重连最新服务器地址，或<strong>一键导出应急离线档案包（含资料与头像图片）</strong>发送给课题组管理员，由管理员在后台一键导入上线。
            </p>
            <div class="kit-offline-actions">
              <button type="button" class="kit-offline-btn" id="kitRetryConnectBtn">
                ↻ 重新寻址并连接后端
              </button>
              <button type="button" class="kit-offline-btn primary" id="kitExportOfflineBtn">
                ⬇ 导出应急离线档案包 (.aiphysics.json)
              </button>
            </div>
          </div>

          <div class="kit-item full">
            <button class="copy-mail-box" id="kitSubmitBtn" type="submit" style="justify-content:center;width:100%">
              验证并推送至后端审核
            </button>
          </div>
        </form>
      </div>
    </div>
  `}function se(t){const e=document.getElementById(t);e&&(e.classList.add("open"),document.body.style.overflow="hidden")}function le(t){const e=document.getElementById(t);e&&(e.classList.remove("open"),document.body.style.overflow="")}function Pe(t){return t?String(t).replace(/<a\s+href="(https?:\/\/[^"]+)"(?![^>]*\btarget=)/gi,'<a href="$1" target="_blank" rel="noopener noreferrer"'):""}function We(t){var l,u;const e=B.members.find(c=>c.id===t);if(!e)return;const a=document.getElementById("memberDrawerBody");if(!a)return;const r=ne(e),i=r.length>1;let n=i?(V[e.id]||0)%r.length:0;a.innerHTML=`
    <div style="display:flex;gap:22px;align-items:center;margin:14px 0 24px">
      <div
        id="drawerAvatarBox"
        class="drawer-avatar-box ${i?"has-easter-egg":""}"
        ${i?`title="点击切换照片 (${n+1}/${r.length})"`:""}
      >
        ${oe(e,r,n)}
        ${i?`<span class="easter-egg-dot" style="opacity:1;transform:none">${o(W(n,r.length))}</span>`:""}
      </div>
      <div>
        <div class="scholar-meta">${o(ie[e.role]||e.role)}</div>
        <h3 style="font-family:var(--font-serif);font-size:1.6rem;margin:2px 0">${o(e.name)}</h3>
        <div style="color:var(--ink-muted);font-size:0.86rem">${o(e.nameEn||"")} · ${o(e.title||"")}</div>
      </div>
    </div>
    ${e.motto?`<blockquote class="pi-quote" style="font-size:0.98rem">“${o(e.motto)}”</blockquote>`:""}
    ${e.research?`<div style="font-size:0.88rem;margin-bottom:16px"><strong>研究方向：</strong>${o(e.research)}</div>`:""}
    <div class="link-row">${Me(e)}</div>
    <div class="paper-markdown">
      ${Pe(e.bodyHtml)||"<p>暂未添加详细个人介绍。</p>"}
    </div>
    <div class="drawer-foot-bar">
      <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted)">
        FILE // 01-content/members/${o(e.fileName||`${e.id}.md`)}
      </div>
      ${e.role!=="pi"&&e.role!=="copi"?`<button type="button" class="drawer-edit-btn" id="drawerEditMemberBtn" data-edit-id="${o(e.id)}">✎ 在此基础上修改我的档案</button>`:""}
    </div>
  `,a.querySelectorAll("[data-copy-email]").forEach(c=>De(c)),i&&((l=document.getElementById("drawerAvatarBox"))==null||l.addEventListener("click",()=>{n=(n+1)%r.length,V[e.id]=n;const c=document.getElementById("drawerAvatarBox");c==null||c.querySelectorAll(".reel-img").forEach((k,d)=>{k.classList.toggle("is-active",d===n)});const p=c==null?void 0:c.querySelector(".easter-egg-dot");p&&(p.textContent=W(n,r.length))})),(u=document.getElementById("drawerEditMemberBtn"))==null||u.addEventListener("click",()=>{le("memberDrawerModal"),se("memberKitModal"),Z("update",e.id,!0),fe(),j()}),se("memberDrawerModal")}function ze(t,e){const r=(t==="resource"?B.resources:B.moments).find(i=>i.id===e);r&&(document.getElementById("lightboxImg").src=L(r.image||""),document.getElementById("lightboxImg").alt=r.title||"",document.getElementById("lightboxMeta").textContent=t==="resource"?`${r.code||""} — ${r.specs||""}`:`${r.date||""} · ${r.location||""}`,document.getElementById("lightboxTitle").textContent=r.title||"",document.getElementById("lightboxDesc").textContent=r.bodyRaw||"",se("lightboxModal"))}function De(t){if(!t||t._copyBound)return;t._copyBound=!0;const e=t.textContent;t.addEventListener("click",async a=>{a.preventDefault(),a.stopPropagation();const r=t.dataset.copyEmail||"";r&&(await Le(r),t.classList.add("is-copied"),t.textContent=`✓ 已复制 ${r}`,Re(`✓ 已复制邮箱：${r}`),clearTimeout(t._resetTimer),t._resetTimer=setTimeout(()=>{t.classList.remove("is-copied"),t.textContent=e},2200))})}function Ve(){var c,p,k,d,b,y,S;const t=document.getElementById("navbar"),e=document.getElementById("heroSection"),a=()=>{if(!t||!e)return;const m=e.offsetHeight-80;t.classList.toggle("on-paper",window.scrollY>Math.max(80,m*.25))};a(),window.addEventListener("scroll",a,{passive:!0});const r=document.getElementById("heroVideo"),i=document.getElementById("videoToggleBtn");if(r){const m=()=>r.classList.add("ready");r.readyState>=2&&m(),r.addEventListener("loadeddata",m),r.addEventListener("canplay",m),Q&&r.pause()}r&&i&&i.addEventListener("click",()=>{r.paused?(r.play(),Q=!1,i.textContent="❚❚ PAUSE 4K"):(r.pause(),Q=!0,i.textContent="▶ PLAY 4K STREAM")}),document.querySelectorAll("[data-lightbox-type]").forEach(m=>{m.addEventListener("click",()=>ze(m.dataset.lightboxType,m.dataset.itemId))}),document.querySelectorAll("[data-member-id]").forEach(m=>{m.addEventListener("click",()=>We(m.dataset.memberId))}),document.querySelectorAll("[data-stop-drawer]").forEach(m=>{m.addEventListener("click",v=>v.stopPropagation())}),document.querySelectorAll("[data-copy-email]").forEach(m=>De(m)),document.querySelectorAll("[data-cycle-member]").forEach(m=>{m.addEventListener("click",v=>{v.stopPropagation();const w=m.dataset.cycleMember,s=(B.members||[]).find(h=>h.id===w),f=ne(s);if(f.length<=1)return;const E=((V[w]||0)+1)%f.length;V[w]=E,m.querySelectorAll(".reel-img").forEach((h,A)=>{h.classList.toggle("is-active",A===E)});const g=m.querySelector(".easter-egg-dot");g&&(g.textContent=W(E,f.length)),m.title=`点击切换照片 (${E+1}/${f.length})`})}),document.querySelectorAll("[data-pi-switch]").forEach(m=>{m.addEventListener("click",()=>{const v=m.dataset.piSwitch,w=Number(m.dataset.variantIdx||0),s=m.dataset.variantUrl,f=m.dataset.variantLabel;if(me[v]===w)return;me[v]=w;const E=document.querySelector(`[data-pi-portrait-root="${v}"]`),g=document.querySelector(`[data-pi-img="${v}"]`),h=document.querySelector(`[data-pi-badge="${v}"]`);E==null||E.querySelectorAll("[data-pi-switch]").forEach(A=>{A.classList.toggle("active",Number(A.dataset.variantIdx)===w)}),g&&s&&(g.classList.add("switching"),setTimeout(()=>{g.src=s,h&&(h.textContent=`STYLE 0${w+1} // ${f}`),g.onload=()=>g.classList.remove("switching"),setTimeout(()=>g.classList.remove("switching"),120)},140))})}),document.querySelectorAll("#memberFilters [data-filter]").forEach(m=>{m.addEventListener("click",()=>{R=m.dataset.filter,ve(!0)})});const n=document.getElementById("copyEmailBtn");n==null||n.addEventListener("click",async()=>{const m=n.dataset.email||"";await Le(m);const v=document.getElementById("copyHint");v&&(v.textContent="已复制 ✓",setTimeout(()=>v.textContent="点击复制邮箱",2200)),Re(`✓ 已复制课题组邮箱：${m}`)}),(c=document.getElementById("openMemberKitBtn"))==null||c.addEventListener("click",()=>{se("memberKitModal"),Ke(),ue(),j()}),document.querySelectorAll("[data-kit-mode]").forEach(m=>{m.addEventListener("click",()=>{const v=m.dataset.kitMode==="update"?"update":"create";v==="create"&&T==="update"&&ce(!0),Z(v,P,!1),ue(),K()})}),(p=document.getElementById("kitTargetMemberSelect"))==null||p.addEventListener("change",m=>{const v=String(m.target.value||"").trim();P=v,v&&(je(v),fe())}),(k=document.getElementById("kitCaptchaBox"))==null||k.addEventListener("click",()=>{j()}),(d=document.getElementById("kitClearDraftBtn"))==null||d.addEventListener("click",()=>{ce(!0)}),(b=document.getElementById("kitRetryConnectBtn"))==null||b.addEventListener("click",async()=>{const m=document.getElementById("kitRetryConnectBtn");m&&(m.textContent="正在寻址重连..."),await Y();const v=await j();m&&(m.textContent="↻ 重新寻址并连接后端"),v?$("✓ 已成功连接至后端审核服务！请输入验证码后直接点击下方推送。",!0):$("当前仍未连接上审核服务器，建议直接点击「导出应急离线档案包」发给管理员。",!1)}),(y=document.getElementById("kitExportOfflineBtn"))==null||y.addEventListener("click",()=>{Xe()});const l=document.getElementById("memberKitForm");l==null||l.addEventListener("input",()=>{G(),K()}),l==null||l.addEventListener("change",()=>{G(),K()}),Je(),(S=document.getElementById("memberKitForm"))==null||S.addEventListener("submit",async m=>{var E;m.preventDefault();const v=m.currentTarget;let w=O();if(w||(await Y(),w=O()),!w){q(!0),$("未检测到在线审核地址，已为您开启下方应急离线档案包导出通道。",!1);return}if(ee)return;if(T==="update"&&!P){$("请先在上方下拉框中选择您要修改的个人档案。",!1),(E=document.getElementById("kitTargetMemberSelect"))==null||E.focus();return}if(!ae){$("正在获取安全验证码，若服务器维护中可使用下方应急离线包通道...",!1),await j()||q(!0);return}const s=()=>{const g=new FormData(v),h=new FormData;if(h.append("captchaId",ae),h.append("captchaCode",String(g.get("captchaCode")||"").trim()),h.append("inviteCode",String(g.get("inviteCode")||"").trim()),T==="update"&&P){h.append("targetMemberId",P);const A=x.filter(z=>z.kind==="existing"&&z.rawRef).map(z=>z.rawRef);h.append("keepExtraAvatars",JSON.stringify(A))}if(h.append("name",String(g.get("name")||"").trim()),h.append("nameEn",String(g.get("nameEn")||"").trim()),h.append("role",String(g.get("role")||"master")),h.append("title",String(g.get("title")||"").trim()),h.append("research",String(g.get("research")||"").trim()),h.append("motto",String(g.get("motto")||"").trim()),h.append("email",String(g.get("email")||"").trim()),h.append("github",String(g.get("github")||"").trim()),h.append("bodyRaw",String(g.get("body")||"").trim()),I.croppedDataUri){const A=xe(I.croppedDataUri,"cover-portrait.jpg");A&&h.append("avatarFile",A)}return x.filter(A=>A.kind==="new"&&A.croppedDataUri).slice(0,F).forEach((A,z)=>{const be=xe(A.croppedDataUri,`lifestyle-${z+1}.jpg`);be&&h.append("extraAvatarFiles",be)}),h},f=document.getElementById("kitSubmitBtn");ee=!0,f&&(f.textContent="正在校验验证码并加密推送...");try{let g;try{g=await fetch(`${w}/api/v1/submissions`,{method:"POST",body:s()})}catch{if(await Y())w=O(),g=await fetch(`${w}/api/v1/submissions`,{method:"POST",body:s()});else throw new Error("network_unreachable")}if(g.status>=502||g.status===404){if(await Y()){await j(),$("检测到服务器隧道已更新，验证码已自动刷新，请重新输入验证码提交。",!1);return}q(!0),$(`审核网关暂时不可达 (HTTP ${g.status})，草稿已自动保存，您可使用下方「导出应急离线档案包」保底回传。`,!1);return}const h=await g.json().catch(()=>({}));if(g.ok){q(!1);const A=T==="update";ce(!0),$(`✓ ${A?"档案修改申请已提交！管理员审核通过后将自动更新您的主页内容与生活照。":h.message||"提交成功！待管理员审核通过后将在门户展示。"}（回执单号：${h.submissionId||"OK"}）`,!0),await j()}else{$(h.detail||`提交未通过校验 (HTTP ${g.status})，请重试。`,!1),await j();const A=document.getElementById("kitCaptchaInput");A&&(A.value="")}}catch{q(!0),$("连接后端审核服务器失败！您的资料已保存在本机草稿箱，可直接点击下方「导出应急离线档案包」发给管理员导入。",!1)}finally{ee=!1,f&&(f.textContent=T==="update"?"验证并提交修改申请":"验证并推送至后端审核")}}),document.querySelectorAll("[data-close-modal]").forEach(m=>{m.addEventListener("click",()=>le(m.dataset.closeModal))}),document.querySelectorAll(".modal-mask").forEach(m=>{m.addEventListener("click",v=>{v.target===m&&le(m.id)})});const u=new IntersectionObserver(m=>{m.forEach(v=>{v.isIntersecting&&(v.target.classList.add("visible"),u.unobserve(v.target))})},{threshold:.08});document.querySelectorAll(".reveal:not(.visible)").forEach(m=>u.observe(m))}window.addEventListener("keydown",t=>{t.key==="Escape"&&["lightboxModal","memberDrawerModal","memberKitModal"].forEach(le)});function Re(t){let e=document.getElementById("paperSyncToast");e||(e=document.createElement("div"),e.id="paperSyncToast",e.style.cssText="position:fixed;bottom:24px;right:24px;z-index:400;padding:10px 18px;background:#111317;color:#fff;font-family:var(--font-mono);font-size:0.74rem;transition:opacity 0.3s ease;",document.body.appendChild(e)),e.textContent=t,e.style.opacity="1",clearTimeout(e._t),e._t=setTimeout(()=>e.style.opacity="0",2600)}function ve(t=!1){const e=window.scrollY;document.getElementById("app").innerHTML=Fe(),t&&(document.querySelectorAll(".reveal").forEach(a=>a.classList.add("visible")),window.scrollTo({top:e,behavior:"instant"})),Ve()}function $(t,e=!1){const a=document.getElementById("kitFeedbackBox");a&&(a.textContent=t,a.style.display="block",a.classList.toggle("success",e))}function N(){if(M.type==="cover")return I.sourceDataUri?I:null;const t=x[M.index];return t&&t.kind==="new"&&t.sourceDataUri?t:null}function Oe(t,e){if(!t||!e)return{panX:0,panY:0,scale:1};const a=D,r=e.naturalWidth||1,i=e.naturalHeight||1,n=t.rotation%180===0?r:i,l=t.rotation%180===0?i:r,c=Math.max(a/n,a/l)*(t.zoom||1),p=Math.max(0,(n*c-a)/2),k=Math.max(0,(l*c-a)/2);return t.panX=Math.max(-p,Math.min(p,t.panX||0)),t.panY=Math.max(-k,Math.min(k,t.panY||0)),{panX:t.panX,panY:t.panY,scale:c}}function H(t=!0){const e=document.getElementById("kitCropCanvas"),a=document.getElementById("kitCropEmptyHint"),r=document.getElementById("kitCropZoom"),i=document.getElementById("kitCropZoomVal"),n=document.getElementById("kitCropTargetLabel");if(!e)return;const l=e.getContext("2d");if(!l)return;const u=N();if(n&&(n.textContent=M.type==="cover"?"✂ 正在调整：封面正照（按住画面拖动移位 · 滚轮/滑块缩放）":`✂ 正在调整：生活照 #${M.index+1}（按住画面拖动移位 · 滚轮/滑块缩放）`),!u||!U){l.clearRect(0,0,e.width,e.height),a&&(a.style.display="grid",a.innerHTML=M.type==="cover"&&I.existingUrl?"当前正在使用线上已有封面<br/>上传新照片后可在此自由拖动与裁剪":"上传新照片或点击上方新图片缩略图<br/>可在此自由拖动移位与缩放构图"),r&&(r.value="100",r.disabled=!0),i&&(i.textContent="100%");return}a&&(a.style.display="none"),r&&(r.disabled=!1,r.value=String(Math.round((u.zoom||1)*100))),i&&(i.textContent=`${Math.round((u.zoom||1)*100)}%`);const c=D,{panX:p,panY:k,scale:d}=Oe(u,U);l.clearRect(0,0,c,c),l.fillStyle="#f6f5f0",l.fillRect(0,0,c,c),l.save(),l.translate(c/2+p,c/2+k),l.rotate((u.rotation||0)*Math.PI/180),l.drawImage(U,-U.naturalWidth*d/2,-U.naturalHeight*d/2,U.naturalWidth*d,U.naturalHeight*d),l.restore(),t&&(window.clearTimeout(Ee),Ee=window.setTimeout(()=>{u.croppedDataUri=e.toDataURL("image/jpeg",.88),pe(),G(),K()},50))}function _(t,e=-1){M={type:t,index:e},t==="cover"?C=0:e>=0&&(C=(!!(I.croppedDataUri||I.existingUrl)?1:0)+e);const a=N();if(!a){U=null,pe(),H(!1),G();return}const r=new Image;r.onload=()=>{U=r,a.croppedDataUri?H(!1):H(!0),pe(),G()},r.src=a.sourceDataUri}function pe(){const t=document.getElementById("kitCoverThumbTile");if(t){t.classList.toggle("active",M.type==="cover");const a=I.croppedDataUri||I.existingUrl;a?t.innerHTML=`<img src="${o(a)}" alt="封面" /><span class="kit-thumb-tag">封面</span>`:t.innerHTML='<span style="font-size:0.7rem;color:var(--ink-muted)">待上传</span>'}const e=document.getElementById("kitExtraThumbsRow");if(e&&(e.innerHTML="",x.forEach((a,r)=>{const i=document.createElement("div");i.className=`kit-thumb-tile ${M.type==="extra"&&M.index===r?"active":""}`;const n=a.kind==="new"?a.croppedDataUri||a.sourceDataUri:a.url;i.title=a.kind==="new"?`点击在下方裁剪调整生活照 #${r+1}`:`已上线生活照 #${r+1}`,i.innerHTML=`
      <img src="${o(n)}" alt="生活照 ${r+1}" />
      <span class="kit-thumb-tag">生活 ${r+1}</span>
    `;const l=document.createElement("button");l.type="button",l.className="kit-thumb-del",l.textContent="✕",l.title="移除这张生活照",l.addEventListener("click",u=>{u.stopPropagation(),x.splice(r,1),C=0,_("cover",-1),K()}),i.appendChild(l),i.addEventListener("click",()=>{a.kind==="new"?_("extra",r):(C=(!!(I.croppedDataUri||I.existingUrl)?1:0)+r,G())}),e.appendChild(i)}),x.length<F)){const a=document.createElement("button");a.type="button",a.className="kit-thumb-add",a.innerHTML=`<strong style="font-size:1rem;line-height:1">+</strong><span>生活照 (${x.length}/${F})</span>`,a.addEventListener("click",()=>{var r;(r=document.getElementById("kitExtraFilesInput"))==null||r.click()}),e.appendChild(a)}}function Ge(){const t=I.croppedDataUri||I.existingUrl,e=x.map(a=>a.kind==="new"?a.croppedDataUri||a.sourceDataUri:a.url).filter(Boolean);return[t,...e].filter(Boolean)}function G(){var k;const t=document.getElementById("kitLiveCardPreview"),e=document.getElementById("memberKitForm");if(!t||!e)return;const a=new FormData(e),r=String(a.get("name")||"").trim()||"您的姓名",i=String(a.get("nameEn")||"").trim()||"Your Name",n=String(a.get("role")||"master"),l=String(a.get("title")||"").trim()||ie[n]||"课题组成员",u=String(a.get("research")||a.get("motto")||"").trim()||"在此实时预览主页展示效果…",c=Ge();C>=c.length&&(C=0),c[C];const p=c.length>1;t.innerHTML=`
    <article class="scholar-card">
      <div
        class="scholar-portrait ${p?"has-easter-egg":""}"
        id="kitPreviewCardPortrait"
        ${p?'title="点击测试多张照片切换效果"':""}
      >
        ${c.length?oe({name:r,nameEn:i,role:n},c,C):`<div class="paper-monogram"><span class="glyph">${o(Ce(r,i))}</span><span class="role-tag">${o(n.toUpperCase())}</span></div>`}
        ${p?`<span class="easter-egg-dot" style="opacity:1;transform:none">${o(W(C,c.length))} 点击测试</span>`:""}
      </div>
      <div>
        <div class="scholar-meta">${o(l)}</div>
        <h4 class="scholar-name">${o(r)}</h4>
      </div>
      <p class="scholar-topic">${o(u)}</p>
    </article>
  `,p&&((k=document.getElementById("kitPreviewCardPortrait"))==null||k.addEventListener("click",()=>{C=(C+1)%c.length;const d=document.getElementById("kitPreviewCardPortrait");d==null||d.querySelectorAll(".reel-img").forEach((y,S)=>{y.classList.toggle("is-active",S===C)});const b=d==null?void 0:d.querySelector(".easter-egg-dot");b&&(b.textContent=`${W(C,c.length)} 点击测试`)}))}function ue(){_(M.type,M.index)}function Je(){var c,p,k;(c=document.getElementById("kitCoverThumbTile"))==null||c.addEventListener("click",()=>{_("cover",-1)});const t=document.getElementById("kitAvatarFile");t==null||t.addEventListener("change",async()=>{var y;const d=(y=t.files)==null?void 0:y[0];if(!d)return;if(d.size>5*1024*1024){$("封面照片体积不能超过 5 MB，请压缩后重试。",!1),t.value="";return}const b=await Ie(d);t.value="",b&&(I={sourceDataUri:b,croppedDataUri:"",existingUrl:"",zoom:1,panX:0,panY:0,rotation:0},_("cover",-1))});const e=document.getElementById("kitExtraFilesInput");e==null||e.addEventListener("change",async()=>{const d=Array.from(e.files||[]);if(e.value="",!d.length)return;const b=F-x.length;if(b<=0){$(`生活照最多可添加 ${F} 张。`,!1);return}let y=-1;for(const S of d.slice(0,b)){if(S.size>5*1024*1024){$(`图片「${S.name}」超过 5 MB，已跳过。`,!1);continue}const m=await Ie(S);m&&(x.push({kind:"new",sourceDataUri:m,croppedDataUri:"",zoom:1,panX:0,panY:0,rotation:0}),y=x.length-1,await new Promise(v=>{const w=new Image;w.onload=()=>{const s=x[y],f=document.createElement("canvas");f.width=D,f.height=D;const E=f.getContext("2d"),{panX:g,panY:h,scale:A}=Oe(s,w);E.fillStyle="#f6f5f0",E.fillRect(0,0,D,D),E.save(),E.translate(D/2+g,D/2+h),E.drawImage(w,-w.naturalWidth*A/2,-w.naturalHeight*A/2,w.naturalWidth*A,w.naturalHeight*A),E.restore(),s.croppedDataUri=f.toDataURL("image/jpeg",.88),v()},w.onerror=()=>v(),w.src=m}))}y>=0&&_("extra",y)});const a=document.getElementById("kitCropStage");let r=!1,i=0,n=0;a==null||a.addEventListener("pointerdown",d=>{var y;!N()||!U||(r=!0,i=d.clientX,n=d.clientY,(y=a.setPointerCapture)==null||y.call(a,d.pointerId))}),a==null||a.addEventListener("pointermove",d=>{if(!r)return;const b=N();if(!b||!U)return;const y=a.getBoundingClientRect(),S=D/Math.max(y.width,1);b.panX+=(d.clientX-i)*S,b.panY+=(d.clientY-n)*S,i=d.clientX,n=d.clientY,H(!0)});const l=()=>{r=!1};a==null||a.addEventListener("pointerup",l),a==null||a.addEventListener("pointercancel",l),a==null||a.addEventListener("wheel",d=>{const b=N();if(!b||!U)return;d.preventDefault();const y=d.deltaY<0?.08:-.08;b.zoom=Math.max(1,Math.min(3,(b.zoom||1)+y)),H(!0)},{passive:!1});const u=document.getElementById("kitCropZoom");u==null||u.addEventListener("input",()=>{const d=N();!d||!U||(d.zoom=Math.max(1,Math.min(3,Number(u.value||100)/100)),H(!0))}),(p=document.getElementById("kitCropResetBtn"))==null||p.addEventListener("click",()=>{const d=N();!d||!U||(d.zoom=1,d.panX=0,d.panY=0,d.rotation=0,H(!0))}),(k=document.getElementById("kitCropRotateBtn"))==null||k.addEventListener("click",()=>{const d=N();!d||!U||(d.rotation=((d.rotation||0)+90)%360,d.panX=0,d.panY=0,H(!0))})}function Z(t,e="",a=!0){var n,l,u;T=t==="update"?"update":"create",(n=document.getElementById("kitModeCreateBtn"))==null||n.classList.toggle("active",T==="create"),(l=document.getElementById("kitModeUpdateBtn"))==null||l.classList.toggle("active",T==="update"),(u=document.getElementById("kitTargetPicker"))==null||u.classList.toggle("visible",T==="update");const r=document.getElementById("kitTargetMemberSelect"),i=document.getElementById("kitSubmitBtn");if(i&&!ee&&(i.textContent=T==="update"?"验证并提交修改申请":"验证并推送至后端审核"),T==="create"){P="",r&&(r.value=""),I.existingUrl="",x=x.filter(c=>c.kind==="new");return}e&&(P=e,r&&(r.value=e),a&&je(e))}function je(t){const e=document.getElementById("memberKitForm"),a=(B.members||[]).find(n=>n.id===t);if(!e||!a)return;e.elements.name.value=a.name||"",e.elements.nameEn.value=a.nameEn||"",["postdoc","phd","master","undergrad","alumni"].includes(a.role)&&(e.elements.role.value=a.role),e.elements.title.value=a.title||"",e.elements.research.value=a.research||"",e.elements.motto.value=a.motto||"",e.elements.email.value=a.email||"",e.elements.github.value=a.github||"",e.elements.body.value=a.bodyRaw||"",I={sourceDataUri:"",croppedDataUri:"",existingUrl:a.avatarUrl?L(a.avatarUrl):"",zoom:1,panX:0,panY:0,rotation:0},x=(Array.isArray(a.extraAvatarUrls)&&a.extraAvatarUrls.length?a.extraAvatarUrls:a.altAvatarUrl?[a.altAvatarUrl]:[]).filter(Boolean).slice(0,F).map(n=>({kind:"existing",url:L(n),rawRef:n})),C=0,_("cover",-1);const i=document.getElementById("kitDraftStatus");i&&(i.textContent=`✓ 已自动载入「${a.name}」的当前主页内容与照片，直接修改即可`)}function q(t){const e=document.getElementById("kitOfflineFallbackBox");e&&e.classList.toggle("visible",!!t)}function fe(){const t=document.getElementById("memberKitForm");if(!t)return;const e=new FormData(t),a={mode:T,targetMemberId:T==="update"?P:"",name:String(e.get("name")||""),nameEn:String(e.get("nameEn")||""),role:String(e.get("role")||"master"),title:String(e.get("title")||""),research:String(e.get("research")||""),motto:String(e.get("motto")||""),email:String(e.get("email")||""),github:String(e.get("github")||""),body:String(e.get("body")||""),coverCropped:I.croppedDataUri||"",extraItems:x.map(i=>i.kind==="existing"?{kind:"existing",url:i.url,rawRef:i.rawRef}:{kind:"new",croppedDataUri:i.croppedDataUri||""}),savedAt:Date.now()};if(a.name||a.nameEn||a.title||a.research||a.motto||a.email||a.body||a.coverCropped||a.extraItems.length>0)try{localStorage.setItem(re,JSON.stringify(a));const i=document.getElementById("kitDraftStatus");if(i){const n=new Date(a.savedAt).toLocaleTimeString("zh-CN",{hour12:!1});i.textContent=`✓ 草稿已实时暂存于本机 (${n})`}}catch{try{localStorage.setItem(re,JSON.stringify({...a,coverCropped:"",extraItems:[]}))}catch{}}}function K(){window.clearTimeout(de),de=window.setTimeout(fe,260)}function Ke(){const t=document.getElementById("memberKitForm");if(t)try{const e=localStorage.getItem(re);if(!e)return;const a=JSON.parse(e);if(!a||typeof a!="object")return;if(a.mode==="update"){if(Z("update",a.targetMemberId||"",!1),a.targetMemberId){const n=(B.members||[]).find(l=>l.id===a.targetMemberId);n!=null&&n.avatarUrl&&!a.coverCropped&&(I.existingUrl=L(n.avatarUrl))}}else Z("create","",!1);const r=["name","nameEn","role","title","research","motto","email","github","body"];let i=!1;for(const n of r)a[n]&&t.elements[n]&&(t.elements[n].value=a[n],i=!0);if(a.coverCropped&&(I={sourceDataUri:a.coverCropped,croppedDataUri:a.coverCropped,existingUrl:"",zoom:1,panX:0,panY:0,rotation:0},i=!0),Array.isArray(a.extraItems)&&a.extraItems.length&&(x=a.extraItems.map(n=>n.kind==="existing"?{kind:"existing",url:n.url,rawRef:n.rawRef}:n.croppedDataUri?{kind:"new",sourceDataUri:n.croppedDataUri,croppedDataUri:n.croppedDataUri,zoom:1,panX:0,panY:0,rotation:0}:null).filter(Boolean).slice(0,F),i=!0),i){const n=document.getElementById("kitDraftStatus");if(n&&a.savedAt){const l=new Date(a.savedAt).toLocaleString("zh-CN",{hour12:!1});n.textContent=`✓ 已为您自动恢复上次未提交的草稿（保存于 ${l}）`}}}catch{}}function ce(t=!1){window.clearTimeout(de),I={sourceDataUri:"",croppedDataUri:"",existingUrl:"",zoom:1,panX:0,panY:0,rotation:0},x=[],U=null,M={type:"cover",index:-1},C=0;try{localStorage.removeItem(re)}catch{}if(t){const e=document.getElementById("memberKitForm");e==null||e.reset(),Z("create","",!1),ue();const a=document.getElementById("kitDraftStatus");a&&(a.textContent="✓ 已清空本地草稿")}}function Xe(){const t=document.getElementById("memberKitForm");if(!t)return;if(T==="update"&&!P){$("请先在上方下拉框中选择您要修改的个人档案后再导出。",!1);return}const e=new FormData(t),a=String(e.get("name")||"").trim(),r=String(e.get("nameEn")||"").trim();if(!a||!r){$("请至少填写「中文姓名」和「英文名 / 拼音」后再导出应急档案包。",!1);return}const i=T==="update"?x.filter(p=>p.kind==="existing"&&p.rawRef).map(p=>p.rawRef):void 0,n={schema:"ai-physics-offline-submission/v1",exportedAt:new Date().toISOString(),profile:{...T==="update"&&P?{targetMemberId:P,keepExtraAvatars:i}:{},name:a,nameEn:r,role:String(e.get("role")||"master"),title:String(e.get("title")||"").trim(),research:String(e.get("research")||"").trim(),motto:String(e.get("motto")||"").trim(),email:String(e.get("email")||"").trim(),github:String(e.get("github")||"").trim(),bodyRaw:String(e.get("body")||"").trim()},avatarDataUri:I.croppedDataUri||"",extraAvatarDataUris:x.filter(p=>p.kind==="new"&&p.croppedDataUri).map(p=>p.croppedDataUri)},l=new Blob([JSON.stringify(n,null,2)],{type:"application/json;charset=utf-8"}),u=r.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"member",c=document.createElement("a");c.href=URL.createObjectURL(l),c.download=`member-submission-${u}.aiphysics.json`,document.body.appendChild(c),c.click(),c.remove(),setTimeout(()=>URL.revokeObjectURL(c.href),2e3),$(`✓ 已导出应急离线包「member-submission-${u}.aiphysics.json」（内含文字资料、裁剪封面与生活照），请直接发送给课题组管理员在后台一键导入！`,!0)}async function j(){let t=O();const e=document.getElementById("kitCaptchaBox");if(!e)return!1;if(t||(await Y(),t=O()),!t)return e.textContent="离线 / 点击重试",q(!0),!1;e.textContent="刷新中...";const a=async r=>{const i=new AbortController,n=setTimeout(()=>i.abort(),4500);try{const l=await fetch(`${r}/api/v1/captcha`,{cache:"no-store",signal:i.signal});if(clearTimeout(n),!l.ok)throw new Error("captcha failed");return await l.json()}catch(l){throw clearTimeout(n),l}};try{let r;try{r=await a(t)}catch{if(!await Y())throw new Error("captcha unreachable");r=await a(O())}return ae=r.captchaId||"",q(!1),r.svgDataUri?e.innerHTML=`<img src="${o(r.svgDataUri)}" alt="验证码" />`:e.textContent="点击重试",!0}catch{return ae="",e.textContent="离线 / 点击重试",q(!0),!1}}async function he(t=!1){let e=O();if(!e)return;const a=Date.now();if(t&&a-ye<2500)return;ye=a;const r=async i=>{const n=new AbortController,l=setTimeout(()=>n.abort(),4500);try{const u=await fetch(`${i}/api/v1/public/members`,{signal:n.signal,cache:"no-store"});if(clearTimeout(l),!u.ok)throw new Error("members failed");return await u.json()}catch(u){throw clearTimeout(l),u}};try{let i;try{i=await r(e)}catch{if(!await Y())return;e=O(),i=await r(e)}if(!Array.isArray(i.members)||i.members.length===0&&!i.updatedAt||t&&i.updatedAt&&i.updatedAt===te)return;te=i.updatedAt||a;const n=i.members.map(c=>{const p=Te[c.id],k=(d,b)=>{if(!d)return"";if(b){const y=d.split("?")[0].split("/").pop(),S=b.split("?")[0].split("/").pop();if(y&&y===S)return b}return/^(https?:|data:|blob:)/i.test(d)?d:d.startsWith("/api/")?`${e}${d}`:d};return(p==null?void 0:p.role)==="pi"?p:{...c,email:c.email||(p==null?void 0:p.email)||"",avatarUrl:k(c.avatarUrl,p==null?void 0:p.avatarUrl),altAvatarUrl:k(c.altAvatarUrl,p==null?void 0:p.altAvatarUrl),extraAvatarUrls:Array.isArray(c.extraAvatarUrls)?c.extraAvatarUrls.map((d,b)=>{var y;return k(d,(y=p==null?void 0:p.extraAvatarUrls)==null?void 0:y[b])}).filter(Boolean):[],portraitVariants:Array.isArray(c.portraitVariants)?c.portraitVariants.map((d,b)=>{var y,S;return{...d,url:k(d.url,(S=(y=p==null?void 0:p.portraitVariants)==null?void 0:y[b])==null?void 0:S.url)}}):[]}});n.sort(ge);const l=JSON.stringify(n)!==JSON.stringify(B.members);B={...B,members:n};try{localStorage.setItem($e,JSON.stringify({updatedAt:te,members:n}))}catch{}const u=document.querySelector(".modal-mask.open");l&&!u&&ve(!0)}catch{}}ve(!1);he(!1);document.addEventListener("visibilitychange",()=>{document.visibilityState==="visible"&&he(!0)});window.addEventListener("focus",()=>{he(!0)});
