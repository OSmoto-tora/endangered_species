// 添加全局Promise错误处理程序，捕获未处理的Promise拒绝
window.addEventListener('unhandledrejection', function(event) {
    event.preventDefault(); // 阻止默认的错误显示
    console.log('Promise错误已捕获但已抑制:', event.reason); // 记录错误信息
});

// 创建高德地图图层
const gaodeMapLayer = new ol.layer.Tile({
    title: "高德地图", // 图层标题
    source: new ol.source.XYZ({
        url: 'https://wprd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}', // 高德地图瓦片地址
        wrapX: false // 不允许在X轴方向重复显示地图
    })
});

// 实例化map对象并加载地图
const map = new ol.Map({
    target: 'map', // 地图容器DOM元素ID
    layers: [gaodeMapLayer], // 初始加载的图层
    view: new ol.View({
        center: [104.06, 30.65], // 初始中心点坐标(经度,纬度)
        projection: 'EPSG:4326', // 使用WGS84坐标系
        zoom: 4 // 初始缩放级别
    })
});

// 坐标显示更新函数 - 显示当前鼠标位置或地图中心坐标及缩放级别
function updateCoordinateDisplay(evt) {
    if (!evt) { // 如果没有事件参数，使用当前视图中心
        const center = map.getView().getCenter(); // 获取地图中心坐标
        const zoom = map.getView().getZoom(); // 获取当前缩放级别
        // 更新坐标显示区域内容
        document.querySelector('.coordinate-display').textContent = 
            `经度: ${center[0].toFixed(2)}° 纬度: ${center[1].toFixed(2)}° 缩放级别: ${Math.round(zoom)}`;
        return;
    }
    
    // 获取鼠标位置坐标
    const coordinate = map.getEventCoordinate(evt.originalEvent);
    const zoom = map.getView().getZoom(); // 获取当前缩放级别
    
    // 直接使用坐标值，因为视图已经是EPSG:4326
    document.querySelector('.coordinate-display').textContent = 
        `经度: ${coordinate[0].toFixed(2)}° 纬度: ${coordinate[1].toFixed(2)}° 缩放级别: ${Math.round(zoom)}`;
}

// 绑定鼠标移动事件 - 鼠标在地图上移动时更新坐标显示
map.on('pointermove', updateCoordinateDisplay);

// 绑定视图变化事件（缩放、平移等）- 地图中心变化时更新坐标显示
map.getView().on('change:center', function() {
    updateCoordinateDisplay(null);
});

// 绑定视图分辨率变化事件 - 地图缩放级别变化时更新坐标显示
map.getView().on('change:resolution', function() {
    updateCoordinateDisplay(null);
});

// 侧边栏动物分类展开/收起功能实现
document.querySelectorAll('.category-title').forEach(title => {
    title.addEventListener('click', function() {
        const items = this.nextElementSibling; // 获取分类下的项目列表
        const icon = this.querySelector('i'); // 获取折叠/展开图标
        
        if (items.classList.contains('active')) { // 如果当前是展开状态
            items.classList.remove('active'); // 收起列表
            icon.className = 'fas fa-caret-right'; // 切换为右箭头图标
        } else { // 如果当前是收起状态
            items.classList.add('active'); // 展开列表
            icon.className = 'fas fa-caret-down'; // 切换为下箭头图标
        }
    });
});

// 搜索框功能实现
const searchInput = document.querySelector('.search-box input');
searchInput.addEventListener('input', function() {
    const searchTerm = this.value.toLowerCase().trim(); // 获取搜索词并转为小写
    const animalItems = document.querySelectorAll('.animal-item'); // 获取所有动物项
    const categories = document.querySelectorAll('.animal-category'); // 获取所有分类
    
    // 如果搜索词为空，则显示所有动物
    if (searchTerm === '') {
        animalItems.forEach(item => {
            item.style.display = 'block';
        });
        
        // 更新分类计数
        updateCategoryCounts();
        return;
    }
    
    // 用于跟踪每个分类中匹配的动物数量
    const categoryCounts = {};
    categories.forEach(category => {
        categoryCounts[category] = 0;
    });
    
    // 遍历所有动物项进行搜索匹配
    animalItems.forEach(item => {
        const animalName = item.textContent.trim().toLowerCase(); // 获取动物名称并转为小写
        const category = item.closest('.animal-category'); // 获取所属分类
        
        // 检查动物名称是否包含搜索词
        if (animalName.includes(searchTerm)) {
            item.style.display = 'block'; // 显示匹配的动物项
            categoryCounts[category]++; // 增加该分类的匹配计数
        } else {
            item.style.display = 'none'; // 隐藏不匹配的动物项
        }
    });
    
    // 更新分类计数并控制分类的显示
    categories.forEach(category => {
        const count = categoryCounts[category];
        const countElement = category.querySelector('.category-title span'); // 获取计数元素
        
        // 更新计数文本
        if (count > 0) {
            countElement.textContent = `${count}种`;
            category.style.display = 'block'; // 显示有匹配项的分类
        } else {
            category.style.display = 'none'; // 隐藏没有匹配项的分类
        }
    });
});

// 更新分类计数的函数
function updateCategoryCounts() {
    const categories = document.querySelectorAll('.animal-category');
    
    categories.forEach(category => {
        const animalItems = category.querySelectorAll('.animal-item');
        const countElement = category.querySelector('.category-title span');
        
        // 计算显示中的动物项数量
        let visibleCount = 0;
        animalItems.forEach(item => {
            if (item.style.display !== 'none') {
                visibleCount++;
            }
        });
        
        // 更新计数文本
        countElement.textContent = `${visibleCount}种`;
    });
}

// 动物项点击事件绑定 - 点击动物项时显示详情并定位
document.querySelectorAll('.animal-item').forEach(item => {
    item.addEventListener('click', function(event) {
        const animal = this.getAttribute('data-animal'); // 获取动物ID
        showAnimalInfo(animal, event); // 显示动物信息
    });
});

// 显示动物信息并定位到地图对应位置
function showAnimalInfo(animal, event) {
    const infoPanel = document.getElementById('info-panel');
    infoPanel.style.display = 'block'; // 显示信息面板
    
    // 隐藏所有动物详情
    document.querySelectorAll('.animal-detail').forEach(detail => {
        detail.classList.remove('active');
    });
    
    // 显示选中的动物详情
    const animalDetail = document.getElementById(animal + '-info');
    if (animalDetail) {
        animalDetail.classList.add('active');
    }
    
    // 定位到对应的动物位置
    const animalName = getAnimalNameById(animal, event);
    if (animalName) {
        // 查找对应的动物点要素
        const animalPointsSource = animalPointsLayer.getSource();
        const features = animalPointsSource.getFeatures();
        
        for (let feature of features) {
            if (feature.get('name') === animalName) { // 找到匹配的动物点
                // 获取动物点的坐标
                const coordinate = feature.getGeometry().getCoordinates();
                
                // 设置地图视图，定位到该坐标并放大
                map.getView().animate({
                    center: coordinate, // 目标中心点
                    zoom: 6, // 目标缩放级别
                    duration: 1000 // 动画持续时间(毫秒)
                });
                
                // 高亮显示选中的动物点
                highlightFeature(feature);
                break; // 找到后退出循环
            }
        }
    }
}


// 根据动物ID获取动物名称
function getAnimalNameById(animalId, event) {
    // 动物ID到名称的映射表
    const animalMap = {
        'giant panda': '大熊猫',
        'hainan gibbon': '海南长臂猿',
        'guizhou golden Mmonkey': '黔金丝猴',
        'sichuan golden monkey': '川金丝猴',
        'amur tiger': '东北虎',
        'south china tiger': '华南虎',
        'deer': '麋鹿', 
        'forestmuskdeer': '林麝',
        'horse': '普氏野马',
        'camel': '野骆驼',
        'pangolin': '中华穿山甲',
        'dhole': '豺',
        'dugong': '儒艮',
        'beaver': '河狸',
        'seal': '西太平洋斑海豹',
        'ibis': '朱鹮',
        'tern': '中华凤头燕鸥',
        'pochard': '青头潜鸭',
        'merganser': '中华秋沙鸭',
        'red-crowned crane': '丹顶鹤',
        'siberian crane': '白鹤',
        'gull': '黑嘴端凤头燕鸥',
        'goose': '鸿雁',
        'eagle': '乌雕',
        'hooded crane': '白头鹤',
        'pheasant': '黑颈长尾雉',
        'lizard': '鳄蜥',
        'turtle': '鼋',
        'softshell': '斑鳖',
        'alligator': '扬子鳄',
        'hawksbill': '玳瑁',
        'green': '绿海龟',
        'brown tortoise': '缅甸陆龟',
        'four-eyed turtle': '四眼斑水龟',
        'gecko': '英德睑虎',
        'leopard gecko': '霸王岭睑虎',
        'softshell turtle': '山瑞鳖',
        'snake': '四川温泉蛇',
        'skink': '桓仁滑蜥'
    };
    return animalMap[animalId] || null;// 返回对应的名称或null
}

// 高亮显示选中的动物点
let highlightedFeature = null;// 保存当前高亮的要素
function highlightFeature(feature) {
    // 重置之前高亮的要素
    if (highlightedFeature) {
        animalPointsLayer.getSource().removeFeature(highlightedFeature);
        animalPointsLayer.getSource().addFeature(highlightedFeature);
    }
    
    // 高亮当前要素
    highlightedFeature = feature;
    feature.setStyle(new ol.style.Style({
        image: new ol.style.Circle({
            radius: 12,// 圆点半径
            fill: new ol.style.Fill({
                color: 'rgba(0, 255, 0, 0.8)' // 填充色(绿色半透明)
            }),
            stroke: new ol.style.Stroke({
                color: 'rgba(255, 255, 255, 1)', // 边框色(白色)
                width: 3 // 边框宽度
            })
        })
    }));
}

// 关闭信息面板
document.getElementById('close-info').addEventListener('click', function() {
    document.getElementById('info-panel').style.display = 'none';
});

// 创建动物点图层
const animalPointsLayer = new ol.layer.Vector({
    name: 'animal-points', // 图层名称
    source: new ol.source.Vector({
        features: [ // 点要素集合
            new ol.Feature({
                geometry: new ol.geom.Point([103.12, 30.81]), // 地理位置坐标
                name: '大熊猫', // 动物名称
                type: '哺乳动物' // 动物类型
            }),
            // 以下动物代码与上同
            new ol.Feature({
                geometry: new ol.geom.Point([109.03, 19.17]),
                name: '海南长臂猿',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([108.72, 27.97]),
                name: '黔金丝猴',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([107.86, 33.77]),
                name: '川金丝猴',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([130.98, 44.78]),
                name: '东北虎',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([113.73, 24.82]),
                name: '华南虎',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([120.68, 33.17]),
                name: '麋鹿',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([89.77, 45.23]),
                name: '普氏野马',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([90.18, 40.57]),
                name: '野骆驼',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([116.32, 24.08]),
                name: '中华穿山甲',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([103.98, 32.77]),
                name: '豺',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([107.48, 33.87]),
                name: '林麝',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([109.18, 21.67]),
                name: '儒艮',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([88.57, 47.93]),
                name: '河狸',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([121.58, 39.07]),
                name: '西太平洋斑海豹',
                type: '哺乳动物'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([107.05, 33.07]),
                name: '朱鹮',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([122.37, 29.27]),
                name: '中华凤头燕鸥',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([116.23, 29.17]),
                name: '青头潜鸭',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([127.73, 42.97]),
                name: '中华秋沙鸭',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([124.08, 47.37]),
                name: '丹顶鹤',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([116.07, 29.23]),
                name: '白鹤',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([122.42, 29.32]),
                name: '黑嘴端凤头燕鸥',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([123.47, 45.87]),
                name: '鸿雁',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([119.73, 45.82]),
                name: '乌雕',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([116.13, 29.37]),
                name: '白头鹤',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([100.87, 24.57]),
                name: '黑颈长尾雉',
                type: '鸟类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([109.98, 25.17]),
                name: '鳄蜥',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([112.83, 24.92]),
                name: '鼋',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([120.35, 31.55]),
                name: '斑鳖',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([118.90, 30.89]),
                name: '扬子鳄',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([109.83, 18.48]),
                name: '玳瑁',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([114.52, 20.02]),
                name: '绿海龟',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([101.28, 22.03]),
                name: '缅甸陆龟',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([113.75, 23.71]),
                name: '四眼斑水龟',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([113.41, 24.12]),
                name: '英德睑虎',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([109.15, 19.13]),
                name: '霸王岭睑虎',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([108.37, 23.48]),
                name: '山瑞鳖',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([94.17, 30.02]),
                name: '四川温泉蛇',
                type: '爬行类'
            }),
            new ol.Feature({
                geometry: new ol.geom.Point([125.43, 41.28]),
                name: '桓仁滑蜥',
                type: '爬行类'
            }),
        ]
    }),
    // 动物点的默认样式
    style: new ol.style.Style({
        image: new ol.style.Circle({
            radius: 8, // 圆点半径
            fill: new ol.style.Fill({
                color: 'rgba(255, 0, 0, 0.7)' // 填充色(红色半透明)
            }),
            stroke: new ol.style.Stroke({
                color: 'rgba(255, 255, 255, 0.8)', // 边框色(白色半透明)
                width: 2 // 边框宽度
            })
        })
    })
});

// 创建自然保护区图层
const reserveLayer = new ol.layer.Vector({
    name: 'reserve', // 图层名称
    source: new ol.source.Vector({
        features: [ // 面要素集合
            // 一、哺乳动物类保护区
        new ol.Feature({
            geometry: new ol.geom.Polygon([[ // 多边形顶点坐标数组
                [102.85, 30.52],  // 保护区西北拐点
                [103.42, 30.55],  // 保护区东北拐点
                [103.38, 31.08],  // 保护区东南拐点
                [102.82, 31.05],  // 保护区西南拐点
                [102.85, 30.52]  // 闭合点
            ]]),
            name: '四川大熊猫核心保护区' // 保护区名称
        }),
        // 以下保护区代码注释与上同
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [108.7, 18.9],
                [109.3, 18.9],
                [109.3, 19.4],
                [108.7, 19.4],
                [108.7, 18.9]
            ]]),
            name: '海南霸王岭长臂猿保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [108.4, 27.7],
                [109.0, 27.7],
                [109.0, 28.2],
                [108.4, 28.2],
                [108.4, 27.7]
            ]]),
            name: '贵州梵净山黔金丝猴保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [107.5, 33.5],
                [108.2, 33.5],
                [108.2, 34.0],
                [107.5, 34.0],
                [107.5, 33.5]
            ]]),
            name: '秦岭川金丝猴保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [129.8, 44.5],
                [131.2, 44.5],
                [131.2, 45.2],
                [129.8, 45.2],
                [129.8, 44.5]
            ]]),
            name: '东北虎豹国家公园核心区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [113.5, 24.6],
                [114.0, 24.6],
                [114.0, 25.0],
                [113.5, 25.0],
                [113.5, 24.6]
            ]]),
            name: '广东粤北华南虎繁育保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [120.4, 33.0],
                [121.0, 33.0],
                [121.0, 33.4],
                [120.4, 33.4],
                [120.4, 33.0]
            ]]),
            name: '江苏大丰麋鹿保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [89.2, 45.0],
                [90.3, 45.0],
                [90.3, 45.5],
                [89.2, 45.5],
                [89.2, 45.0]
            ]]),
            name: '新疆卡拉麦里普氏野马保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [89.5, 40.3],
                [90.8, 40.3],
                [90.8, 40.8],
                [89.5, 40.8],
                [89.5, 40.3]
            ]]),
            name: '新疆罗布泊野骆驼保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [116.0, 23.8],
                [116.6, 23.8],
                [116.6, 24.3],
                [116.0, 24.3],
                [116.0, 23.8]
            ]]),
            name: '广东车八岭穿山甲保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [103.7, 32.5],
                [104.3, 32.5],
                [104.3, 33.0],
                [103.7, 33.0],
                [103.7, 32.5]
            ]]),
            name: '四川唐家河豺保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [107.2, 33.6],
                [107.8, 33.6],
                [107.8, 34.1],
                [107.2, 34.1],
                [107.2, 33.6]
            ]]),
            name: '秦岭林麝保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [108.8, 21.4],
                [109.5, 21.4],
                [109.5, 21.9],
                [108.8, 21.9],
                [108.8, 21.4]
            ]]),
            name: '广西合浦儒艮保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [88.3, 47.7],
                [88.9, 47.7],
                [88.9, 48.2],
                [88.3, 48.2],
                [88.3, 47.7]
            ]]),
            name: '新疆布尔根河狸保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [121.3, 38.8],
                [121.9, 38.8],
                [121.9, 39.3],
                [121.3, 39.3],
                [121.3, 38.8]
            ]]),
            name: '辽宁大连斑海豹保护区'
        }),

        // 二、鸟类保护区
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [106.8, 32.8],
                [107.3, 32.8],
                [107.3, 33.3],
                [106.8, 33.3],
                [106.8, 32.8]
            ]]),
            name: '陕西汉中朱鹮保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [122.1, 29.1],
                [122.6, 29.1],
                [122.6, 29.4],
                [122.1, 29.4],
                [122.1, 29.1]
            ]]),
            name: '浙江韭山列岛中华凤头燕鸥保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [115.9, 28.9],
                [116.5, 28.9],
                [116.5, 29.4],
                [115.9, 29.4],
                [115.9, 28.9]
            ]]),
            name: '江西鄱阳湖青头潜鸭保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [127.5, 42.7],
                [128.0, 42.7],
                [128.0, 43.2],
                [127.5, 43.2],
                [127.5, 42.7]
            ]]),
            name: '吉林莫莫格中华秋沙鸭保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [123.8, 47.1],
                [124.4, 47.1],
                [124.4, 47.6],
                [123.8, 47.6],
                [123.8, 47.1]
            ]]),
            name: '黑龙江扎龙丹顶鹤保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [115.8, 29.0],
                [116.3, 29.0],
                [116.3, 29.5],
                [115.8, 29.5],
                [115.8, 29.0]
            ]]),
            name: '江西鄱阳湖白鹤保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [122.2, 29.2],
                [122.5, 29.2],
                [122.5, 29.5],
                [122.2, 29.5],
                [122.2, 29.2]
            ]]),
            name: '浙江韭山列岛黑嘴端凤头燕鸥保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [123.2, 45.6],
                [123.8, 45.6],
                [123.8, 46.1],
                [123.2, 46.1],
                [123.2, 45.6]
            ]]),
            name: '内蒙古呼伦湖鸿雁保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [119.5, 45.6],
                [120.0, 45.6],
                [120.0, 46.1],
                [119.5, 46.1],
                [119.5, 45.6]
            ]]),
            name: '内蒙古科尔沁乌雕保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [116.0, 29.2],
                [116.4, 29.2],
                [116.4, 29.6],
                [116.0, 29.6],
                [116.0, 29.2]
            ]]),
            name: '安徽升金湖白头鹤保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [100.6, 24.3],
                [101.2, 24.3],
                [101.2, 24.8],
                [100.6, 24.8],
                [100.6, 24.3]
            ]]),
            name: '云南哀牢山黑颈长尾雉保护区'
        }),

        // 三、爬行类保护区
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [109.7, 25.0],
                [110.3, 25.0],
                [110.3, 25.3],
                [109.7, 25.3],
                [109.7, 25.0]
            ]]),
            name: '广西大瑶山鳄蜥保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [112.6, 24.7],
                [113.1, 24.7],
                [113.1, 25.1],
                [112.6, 25.1],
                [112.6, 24.7]
            ]]),
            name: '广东罗浮山鼋保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [120.1, 31.4],
                [120.6, 31.4],
                [120.6, 31.7],
                [120.1, 31.7],
                [120.1, 31.4]
            ]]),
            name: '江苏太湖斑鳖保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [118.6, 30.7],
                [119.2, 30.7],
                [119.2, 31.1],
                [118.6, 31.1],
                [118.6, 30.7]
            ]]),
            name: '安徽扬子鳄国家级保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [109.6, 18.3],
                [110.1, 18.3],
                [110.1, 18.7],
                [109.6, 18.7],
                [109.6, 18.3]
            ]]),
            name: '海南三亚玳瑁保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [114.3, 19.8],
                [114.8, 19.8],
                [114.8, 20.3],
                [114.3, 20.3],
                [114.3, 19.8]
            ]]),
            name: '广东惠东海龟保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [101.0, 21.8],
                [101.6, 21.8],
                [101.6, 22.3],
                [101.0, 22.3],
                [101.0, 21.8]
            ]]),
            name: '云南西双版纳缅甸陆龟保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [113.5, 23.5],
                [114.0, 23.5],
                [114.0, 23.9],
                [113.5, 23.9],
                [113.5, 23.5]
            ]]),
            name: '广东鼎湖山四眼斑水龟保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [113.2, 24.0],
                [113.6, 24.0],
                [113.6, 24.3],
                [113.2, 24.3],
                [113.2, 24.0]
            ]]),
            name: '广东英德石门台英德睑虎保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [108.9, 19.0],
                [109.4, 19.0],
                [109.4, 19.3],
                [108.9, 19.3],
                [108.9, 19.0]
            ]]),
            name: '海南霸王岭睑虎保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [108.1, 23.3],
                [108.7, 23.3],
                [108.7, 23.7],
                [108.1, 23.7],
                [108.1, 23.3]
            ]]),
            name: '广西巴马山瑞鳖保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [93.9, 29.8],
                [94.5, 29.8],
                [94.5, 30.3],
                [93.9, 30.3],
                [93.9, 29.8]
            ]]),
            name: '西藏芒康四川温泉蛇保护区'
        }),
        new ol.Feature({
            geometry: new ol.geom.Polygon([[
                [125.2, 41.1],
                [125.7, 41.1],
                [125.7, 41.5],
                [125.2, 41.5],
                [125.2, 41.1]
            ]]),
            name: '辽宁桓仁老秃顶子桓仁滑蜥保护区'
        }),                
        ]
    }),
    // 保护区面的样式
    style: new ol.style.Style({
        fill: new ol.style.Fill({
            color: 'rgba(88, 214, 141, 0.3)' // 填充色(绿色半透明)
        }),
        stroke: new ol.style.Stroke({
            color: 'rgba(88, 214, 141, 0.8)', // 边框色(绿色)
            width: 2 // 边框宽度
        })
    }),
    opacity: 0.7 // 图层透明度
});

// 添加图层到地图
map.addLayer(animalPointsLayer); // 添加动物点图层
map.addLayer(reserveLayer); // 添加保护区图层

// 为animalPointsLayer添加点击事件，显示动物分类
// 创建一个隐藏的触发元素用于调试
const layerTrigger = document.createElement('div');
layerTrigger.style.position = 'absolute'; // 绝对定位
layerTrigger.style.left = '-9999px'; // 移出可视区域
layerTrigger.style.top = '-9999px'; // 移出可视区域
layerTrigger.id = 'animal-points-layer-trigger'; // 设置ID
document.body.appendChild(layerTrigger); // 添加到页面

// 添加点击事件处理
layerTrigger.addEventListener('click', function() {
    // 显示所有动物分类
    document.querySelectorAll('.animal-category').forEach(category => {
        const items = category.querySelector('.animal-items');
        const icon = category.querySelector('.category-title h3 i');
        if (!items.classList.contains('active')) { // 如果未展开则展开
            items.classList.add('active');
            icon.className = 'fas fa-caret-down'; // 切换图标
        }
    });
});

// 将const animalPointsLayer与触发元素关联
// 由于JavaScript中const声明的变量无法直接添加点击事件，
// 我们创建一个引用供调试使用
window.debugAnimalPointsLayer = animalPointsLayer;
window.animalPointsLayerClickHandler = function() {
    document.getElementById('animal-points-layer-trigger').click();
};

// 点击地图上的点显示信息
map.on('click', function(evt) {
    // 在点击位置查找要素
    const feature = map.forEachFeatureAtPixel(evt.pixel, function(feature) {
        return feature;
    });
    
    if (feature) { // 如果点击到了要素
        const animalName = feature.get('name'); // 获取动物名称
        let animalId = ''; // 动物ID
        
        // 根据动物名称设置对应的ID
        switch(animalName) {
            case '大熊猫': animalId = 'giant panda'; break;
            case '海南长臂猿': animalId = 'hainan gibbon'; break;
            case '黔金丝猴': animalId = 'guizhou golden Mmonkey'; break;
            case '川金丝猴': animalId = 'sichuan golden monkey'; break;
            case '东北虎': animalId = 'amur tiger'; break;
            case '华南虎': animalId = 'south chaina tiger'; break;
            case '麋鹿': animalId = 'deer'; break;
            case '普氏野马': animalId = 'horse'; break;
            case '野骆驼': animalId = 'camel'; break;
            case '中华穿山甲': animalId = 'pangolin'; break;
            case '豺': animalId = 'dhole'; break;
            case '林麝': animalId = 'forestmuskdeer'; break;
            case '儒艮': animalId = 'dugong'; break;
            case '河狸': animalId = 'beaver'; break;
            case '西太平洋斑海豹': animalId = 'seal'; break;
            case '朱鹮': animalId = 'ibis'; break;
            case '中华凤头燕鸥': animalId = 'tern'; break;
            case '青头潜鸭': animalId = 'pochard'; break;
            case '中华秋沙鸭': animalId = 'merganser'; break;
            case '丹顶鹤': animalId = 'red-crownd crane'; break;
            case '白鹤': animalId = 'siberian crane'; break;
            case '黑嘴端凤头燕鸥': animalId = 'gull'; break;
            case '鸿雁': animalId = 'goose'; break;
            case '乌雕': animalId = 'eagle'; break;
            case '白头鹤': animalId = 'hooded crane'; break;
            case '黑颈长尾雉': animalId = 'pheasant'; break;
            case '鳄蜥': animalId = 'lizard'; break;
            case '鼋': animalId = 'turtle'; break;
            case '斑鳖': animalId = 'softshell'; break;
            case '扬子鳄': animalId = 'alligator'; break;
            case '玳瑁': animalId = 'hawksbill'; break;
            case '绿海龟': animalId = 'green'; break;
            case '缅甸陆龟': animalId = 'brown tortoise'; break;
            case '四眼斑水龟': animalId = 'four-ryed turtle'; break;
            case '英德睑虎': animalId = 'gecko'; break;
            case '霸王岭睑虎': animalId = 'leopard gecko'; break;
            case '山瑞鳖': animalId = 'softshell turtle'; break;
            case '四川温泉蛇': animalId = 'snake'; break;
            case '桓仁滑蜥': animalId = 'skink'; break;
        }
        
        if (animalId) {
            showAnimalInfo(animalId);
        }
    }
});

// 更改鼠标指针样式
map.on('pointermove', function(e) { // 监听地图鼠标移动事件
    const pixel = map.getEventPixel(e.originalEvent); // 获取鼠标在地图上的像素坐标
    const hit = map.hasFeatureAtPixel(pixel); // 判断鼠标位置是否存在地图要素
    map.getTargetElement().style.cursor = hit ? 'pointer' : ''; // 存在要素时指针设为手型，否则恢复默认
});

// 地图控件管理器类
class MapControlsManager { // 定义地图控件管理器类，统一管理绘图、测量等工具
    constructor(map) { // 构造函数，接收地图实例作为参数
        this.map = map; // 存储地图实例
        this.currentTool = null; // 存储当前激活的工具
        this.interactions = { // 存储各类交互实例
            draw: null, // 绘图交互
            measure: null, // 测量交互
            select: null // 选择交互
        };
        this.drawSource = new ol.source.Vector(); // 绘图要素数据源
        this.measureSource = new ol.source.Vector(); // 测量要素数据源
        this.drawingHistory = []; // 用于存储绘制历史记录，支持撤销操作
        this.setupLayers(); // 初始化绘图和测量图层
        this.setupToolbar(); // 初始化工具栏事件绑定
        this.setupDrawingTools(); // 初始化绘图工具
        this.setupMeasurementTools(); // 初始化测量工具
        this.setupClearTools(); // 设置清除工具（撤销/清空）
    }

    // 设置向量图层
    setupLayers() { // 初始化绘图和测量所需的矢量图层
        // 绘制图层
        this.drawLayer = new ol.layer.Vector({ // 创建绘图矢量图层
            source: this.drawSource, // 绑定绘图数据源
            style: new ol.style.Style({ // 设置绘图要素样式
                fill: new ol.style.Fill({ // 填充样式
                    color: 'rgba(255, 255, 255, 0.2)' // 白色半透明填充
                }),
                stroke: new ol.style.Stroke({ // 边框样式
                    color: '#ffcc33', // 边框颜色为金黄色
                    width: 2 // 边框宽度2px
                }),
                image: new ol.style.Circle({ // 点要素样式（圆形）
                    radius: 7, // 圆点半径7px
                    fill: new ol.style.Fill({ // 点填充样式
                        color: '#ffcc33' // 填充色为金黄色
                    })
                })
            })
        });

        // 测量图层
        this.measureLayer = new ol.layer.Vector({ // 创建测量矢量图层
            source: this.measureSource, // 绑定测量数据源
            style: function(feature) { // 动态设置测量要素样式（支持显示测量文本）
                const styles = [ // 基础样式数组
                    new ol.style.Style({
                        fill: new ol.style.Fill({ // 填充样式
                            color: 'rgba(255, 255, 255, 0.2)' // 白色半透明填充
                        }),
                        stroke: new ol.style.Stroke({ // 边框样式
                            color: '#2ecc71', // 边框颜色为绿色
                            width: 2 // 边框宽度2px
                        }),
                        image: new ol.style.Circle({ // 点要素样式（圆形）
                            radius: 7, // 圆点半径7px
                            fill: new ol.style.Fill({ // 点填充样式
                                color: '#2ecc71' // 填充色为绿色
                            })
                        })
                    })
                ];

                // 添加测量结果文本样式
                const measurement = feature.get('measurement'); // 获取要素的测量结果属性
                if (measurement) { // 若存在测量结果
                    styles.push(new ol.style.Style({ // 向样式数组添加文本样式
                        text: new ol.style.Text({ // 文本样式配置
                            text: measurement, // 显示测量结果文本
                            font: '14px Calibri,sans-serif', // 字体样式
                            fill: new ol.style.Fill({ // 文本填充色
                                color: '#ffffff' // 白色文本
                            }),
                            stroke: new ol.style.Stroke({ // 文本边框（增加可读性）
                                color: '#000000', // 黑色边框
                                width: 2 // 边框宽度2px
                            }),
                            offsetY: -15, // 文本向上偏移15px（避免遮挡要素）
                            textAlign: 'center' // 文本居中对齐
                        })
                    }));
                }
                return styles; // 返回组合后的样式
            }
        });

        // 添加图层到地图
        this.map.addLayer(this.measureLayer); // 将测量图层添加到地图
        this.map.addLayer(this.drawLayer); // 将绘图图层添加到地图
    }

    // 设置工具栏
    setupToolbar() { // 绑定工具栏基础工具（平移、缩放）的点击事件
        // 地图工具
        document.getElementById('pan-tool').addEventListener('click', () => { // 平移工具点击事件
            this.switchTool('pan'); // 切换到平移工具
        });

        document.getElementById('zoom-tool').addEventListener('click', () => { // 缩放工具点击事件
            this.switchTool('zoom'); // 切换到缩放工具
        });

        // 激活平移工具作为默认工具
        this.switchTool('pan'); // 初始化时默认激活平移工具
    }

    // 设置绘图工具
    setupDrawingTools() { // 绑定绘图工具（点、线、面）的点击事件
        // 标记点工具
        document.getElementById('point-tool').addEventListener('click', () => { // 点绘图工具点击事件
            this.switchTool('draw', 'Point'); // 切换到绘图工具，类型为点
        });

        // 绘制线工具
        document.getElementById('line-tool').addEventListener('click', () => { // 线绘图工具点击事件
            this.switchTool('draw', 'LineString'); // 切换到绘图工具，类型为线
        });

        // 绘制面工具
        document.getElementById('polygon-tool').addEventListener('click', () => { // 面绘图工具点击事件
            this.switchTool('draw', 'Polygon'); // 切换到绘图工具，类型为面
        });
    }

    // 设置测量工具
    setupMeasurementTools() { // 绑定测量工具（距离、面积）的点击事件
        // 测量距离工具
        document.getElementById('measure-length').addEventListener('click', () => { // 距离测量工具点击事件
            this.switchTool('measure', 'LineString'); // 切换到测量工具，类型为线（测量距离）
        });

        // 测量面积工具
        document.getElementById('measure-area').addEventListener('click', () => { // 面积测量工具点击事件
            this.switchTool('measure', 'Polygon'); // 切换到测量工具，类型为面（测量面积）
        });

        // 清除测量工具
        document.getElementById('clear-measure').addEventListener('click', () => { // 清除测量结果点击事件
            this.clearMeasurements(); // 调用清除测量结果方法
        });
    }

    // 设置清除工具
    setupClearTools() { // 绑定清除工具（撤销上一步、清空全部）的点击事件
        // 清除前一步工具
        document.getElementById('clear-last-tool').addEventListener('click', () => { // 撤销上一步点击事件
            this.clearLastDrawing(); // 调用撤销上一步绘制方法
        });

        // 全部清除工具
        document.getElementById('clear-all-tool').addEventListener('click', () => { // 清空全部点击事件
            this.clearAllDrawings(); // 调用清空全部绘制方法
        });
    }

    // 切换工具
    switchTool(toolType, geometryType = null) { // 工具切换核心方法，接收工具类型和几何类型参数
        // 移除当前交互
        this.removeInteractions(); // 先移除所有已激活的交互

        // 更新按钮状态
        this.updateToolbarButtons(toolType); // 更新工具栏按钮激活状态

        // 设置新工具
        this.currentTool = toolType; // 存储当前工具类型

        switch (toolType) { // 根据工具类型执行对应逻辑
            case 'pan': // 平移工具
                // 启用默认的平移和缩放交互
                this.map.getInteractions().forEach(interaction => { // 遍历地图所有交互
                    if (interaction instanceof ol.interaction.DragPan || // 平移交互
                        interaction instanceof ol.interaction.MouseWheelZoom || // 鼠标滚轮缩放交互
                        interaction instanceof ol.interaction.DoubleClickZoom) { // 双击缩放交互
                        interaction.setActive(true); // 激活这些基础交互
                    }
                });
                break;

            case 'zoom': // 缩放工具
                // 启用缩放交互
                this.map.getInteractions().forEach(interaction => { // 遍历地图所有交互
                    if (interaction instanceof ol.interaction.MouseWheelZoom || // 鼠标滚轮缩放交互
                        interaction instanceof ol.interaction.DoubleClickZoom) { // 双击缩放交互
                        interaction.setActive(true); // 仅激活缩放相关交互
                    }
                });
                break;

            case 'draw': // 绘图工具
                this.addDrawInteraction(geometryType); // 添加绘图交互，指定几何类型
                break;

            case 'measure': // 测量工具
                this.addMeasureInteraction(geometryType); // 添加测量交互，指定几何类型
                break;
        }
    }

    // 移除当前交互
    removeInteractions() { // 移除所有已激活的自定义交互和基础交互
        // 停用所有默认交互
        this.map.getInteractions().forEach(interaction => { // 遍历地图所有交互
            interaction.setActive(false); // 停用交互
        });

        // 移除自定义交互
        if (this.interactions.draw) { // 若存在绘图交互
            this.map.removeInteraction(this.interactions.draw); // 从地图移除绘图交互
        }
        if (this.interactions.measure) { // 若存在测量交互
            this.map.removeInteraction(this.interactions.measure); // 从地图移除测量交互
        }
        if (this.interactions.select) { // 若存在选择交互
            this.map.removeInteraction(this.interactions.select); // 从地图移除选择交互
        }
    }

    // 更新工具栏按钮状态
    updateToolbarButtons(activeTool) { // 根据当前激活工具更新按钮样式
        // 移除所有活动状态
        document.querySelectorAll('.tool-btn').forEach(btn => { // 遍历所有工具按钮
            btn.classList.remove('active'); // 移除active类（取消激活样式）
        });

        // 设置当前工具按钮为活动状态
        let activeBtn; // 存储当前要激活的按钮
        switch (activeTool) { // 根据工具类型匹配对应按钮
            case 'pan':
                activeBtn = document.getElementById('pan-tool'); // 平移工具按钮
                break;
            case 'zoom':
                activeBtn = document.getElementById('zoom-tool'); // 缩放工具按钮
                break;
            case 'draw': // 绘图工具，根据几何类型匹配对应按钮
                if (this.currentGeometryType === 'Point') { // 点绘图
                    activeBtn = document.getElementById('point-tool'); // 点工具按钮
                } else if (this.currentGeometryType === 'LineString') { // 线绘图
                    activeBtn = document.getElementById('line-tool'); // 线工具按钮
                } else if (this.currentGeometryType === 'Polygon') { // 面绘图
                    activeBtn = document.getElementById('polygon-tool'); // 面工具按钮
                }
                break;
            case 'measure': // 测量工具，根据几何类型匹配对应按钮
                if (this.currentGeometryType === 'LineString') { // 距离测量（线）
                    activeBtn = document.getElementById('measure-length'); // 距离测量按钮
                } else if (this.currentGeometryType === 'Polygon') { // 面积测量（面）
                    activeBtn = document.getElementById('measure-area'); // 面积测量按钮
                }
                break;
        }

        if (activeBtn) { // 若找到对应按钮
            activeBtn.classList.add('active'); // 为按钮添加active类（激活样式）
        }
    }

    // 添加绘图交互
    addDrawInteraction(geometryType) { // 添加绘图交互，接收几何类型参数
        this.currentGeometryType = geometryType; // 存储当前绘图的几何类型
        this.interactions.draw = new ol.interaction.Draw({ // 创建绘图交互实例
            source: this.drawSource, // 绑定绘图数据源（存储绘制的要素）
            type: geometryType // 指定绘图几何类型（点/线/面）
        });

        this.map.addInteraction(this.interactions.draw); // 将绘图交互添加到地图

        // 监听绘制结束事件
        this.interactions.draw.on('drawend', (evt) => { // 绘制完成时触发
            // 可以在这里添加绘制完成后的操作，例如添加属性信息等
            console.log('绘制完成:', evt.feature); // 控制台打印绘制完成的要素信息
            // 将绘制的要素添加到历史记录
            this.drawingHistory.push(evt.feature); // 把当前绘制的要素存入历史数组，用于撤销
        });
    }

    // 设置清除工具（重复定义，原代码冗余，保留并注释）
    setupClearTools() { // 重复的清除工具绑定方法（与上方setupClearTools功能一致）
        // 清除前一步工具
        document.getElementById('clear-last-tool').addEventListener('click', () => { // 撤销上一步点击事件
            this.clearLastDrawing(); // 调用撤销上一步绘制方法
        });

        // 全部清除工具
        document.getElementById('clear-all-tool').addEventListener('click', () => { // 清空全部点击事件
            this.clearAllDrawings(); // 调用清空全部绘制方法
        });
    }

    // 撤销绘制
    clearLastDrawing() { // 撤销上一步绘制的要素
        if (this.drawingHistory.length > 0) { // 若存在绘制历史
            // 移除最后一个绘制的要素
            const lastFeature = this.drawingHistory.pop(); // 从历史数组取出最后一个要素
            this.drawSource.removeFeature(lastFeature); // 从绘图数据源移除该要素
        }
    }

    // 清除所有绘制
    clearAllDrawings() { // 清空所有绘制的要素
        this.drawSource.clear(); // 清空绘图数据源（移除所有要素）
        this.drawingHistory = []; // 清空历史记录数组
    }

    // 添加测量交互
    addMeasureInteraction(geometryType) { // 添加测量交互，接收几何类型参数
        this.currentGeometryType = geometryType; // 存储当前测量的几何类型
        this.interactions.measure = new ol.interaction.Draw({ // 创建测量交互实例
            source: this.measureSource, // 绑定测量数据源（存储测量的要素）
            type: geometryType, // 指定测量几何类型（线/面）
            style: new ol.style.Style({ // 测量过程中要素的样式
                fill: new ol.style.Fill({ // 填充样式
                    color: 'rgba(255, 255, 255, 0.2)' // 白色半透明填充
                }),
                stroke: new ol.style.Stroke({ // 边框样式
                    color: '#2ecc71', // 边框颜色为绿色
                    width: 2 // 边框宽度2px
                }),
                image: new ol.style.Circle({ // 点要素样式（圆形）
                    radius: 7, // 圆点半径7px
                    fill: new ol.style.Fill({ // 点填充样式
                        color: '#2ecc71' // 填充色为绿色
                    })
                })
            })
        });

        this.map.addInteraction(this.interactions.measure); // 将测量交互添加到地图

        // 监听绘制开始事件
        this.interactions.measure.on('drawstart', (evt) => { // 测量绘制开始时触发
            this.measureFeature = evt.feature; // 存储当前测量的要素
        });

        // 监听绘制过程事件
        this.interactions.measure.on('drawend', (evt) => { // 测量绘制完成时触发
            const feature = evt.feature; // 获取测量完成的要素
            const geometry = feature.getGeometry(); // 获取要素的几何对象
            let measurement; // 存储测量结果文本
            let unit; // 存储测量单位

            // 确保几何图形在WGS84地理坐标系下进行测量
            let wgs84Geometry; // 存储转换到WGS84坐标系的几何对象
            // 获取地图视图的投影
            const viewProjection = this.map.getView().getProjection(); // 获取当前地图视图的投影
            // 如果不是WGS84坐标系，将几何图形转换到WGS84
            if (viewProjection.getCode() !== 'EPSG:4326') { // 若当前投影不是WGS84
                wgs84Geometry = geometry.clone().transform(viewProjection, 'EPSG:4326'); // 转换为WGS84
            } else { // 若已是WGS84
                wgs84Geometry = geometry.clone(); // 直接克隆几何对象
            }
            
            if (geometryType === 'LineString') { // 若测量类型为线（距离测量）
                // 使用OpenLayers的静态方法计算长度（基于球面）
                const length = ol.sphere.getLength(wgs84Geometry, {
                    projection: 'EPSG:4326', // 输入投影为WGS84
                    radius: 6378137 // WGS84椭球体半径（米）
                });
                if (length > 1000) { // 若长度大于1000米
                    measurement = (length / 1000).toFixed(2); // 转换为千米，保留2位小数
                    unit = 'km'; // 单位为千米
                } else { // 若长度小于等于1000米
                    measurement = Math.round(length); // 转换为米，四舍五入取整
                    unit = 'm'; // 单位为米
                }
                feature.set('measurement', `距离: ${measurement} ${unit}`); // 为要素添加测量结果属性
            } else if (geometryType === 'Polygon') { // 若测量类型为面（面积测量）
                // 使用OpenLayers的静态方法计算面积（基于球面）
                const area = ol.sphere.getArea(wgs84Geometry, {
                    projection: 'EPSG:4326', // 输入投影为WGS84
                    radius: 6378137 // WGS84椭球体半径（米）
                });
                if (area > 1000000) { // 若面积大于1000000平方米
                    measurement = (area / 1000000).toFixed(2); // 转换为平方千米，保留2位小数
                    unit = 'km²'; // 单位为平方千米
                } else { // 若面积小于等于1000000平方米
                    measurement = (area / 10000).toFixed(2); // 转换为公顷，保留2位小数
                    unit = 'ha'; // 单位为公顷
                }
                feature.set('measurement', `面积: ${measurement} ${unit}`); // 为要素添加测量结果属性
            }

            // 添加测量标签
            const textStyle = new ol.style.Text({ // 创建测量文本样式
                text: feature.get('measurement'), // 文本内容为测量结果
                fill: new ol.style.Fill({ // 文本填充色
                    color: '#000' // 黑色文本
                }),
                stroke: new ol.style.Stroke({ // 文本边框（增加可读性）
                    color: '#fff', // 白色边框
                    width: 2 // 边框宽度2px
                }),
                offsetX: 0, // 水平偏移0px
                offsetY: -10, // 垂直向上偏移10px（避免遮挡要素）
                placement: 'line' // 文本沿线条放置（适用于线要素）
            });

            feature.setStyle([ // 为测量要素设置组合样式
                new ol.style.Style({ // 基础样式（填充+边框）
                    fill: new ol.style.Fill({
                        color: 'rgba(255, 255, 255, 0.2)'
                    }),
                    stroke: new ol.style.Stroke({
                        color: '#2ecc71',
                        width: 2
                    })
                }),
                new ol.style.Style({ // 文本样式（测量结果）
                    text: textStyle
                })
            ]);
        });
    }

    // 清除绘制内容
    clearDrawings() { // 清空绘图和测量的所有要素（兼容旧调用）
        this.drawSource.clear(); // 清空绘图数据源
        this.measureSource.clear(); // 清空测量数据源
    }

    // 清除测量内容
    clearMeasurements() { // 仅清空测量要素
        this.measureSource.clear(); // 清空测量数据源
    }
}

// 图层管理器类
class LayerManager { // 定义图层管理器类，统一管理图层显示、透明度、样式等
    constructor(map) { // 构造函数，接收地图实例作为参数
        this.map = map; // 存储地图实例
        this.setupEventListeners(); // 初始化所有图层相关事件绑定
    }

    // 设置事件监听器
    setupEventListeners() { // 绑定图层控制相关的所有事件（显示/隐藏、透明度、样式等）
        // 图层显示/隐藏控制
        const layerControls = [ // 图层显示/隐藏控制配置（按钮ID与图层名称映射）
            { id: 'animal-points-layer', layerName: 'animal-points' }, // 动物点图层
            { id: 'reserve-layer', layerName: 'reserve' } // 保护区图层
        ];

        layerControls.forEach(control => { // 遍历配置，绑定每个图层的显示/隐藏事件
            const checkbox = document.getElementById(control.id); // 获取对应的复选框
            if (checkbox) { // 若复选框存在
                checkbox.addEventListener('change', (e) => { // 监听复选框状态变化
                    const layer = this.getLayerByName(control.layerName); // 根据名称获取图层
                    if (layer) { // 若图层存在
                        layer.setVisible(e.target.checked); // 设置图层可见性（选中则显示，否则隐藏）
                    }
                });
            }
        });

        // 图层透明度控制
        const opacityControls = [ // 图层透明度控制配置（滑块ID与图层名称映射）
            { id: 'animal-points-opacity-slider', layerName: 'animal-points' }, // 动物点图层透明度滑块
            { id: 'reserve-opacity-slider', layerName: 'reserve' } // 保护区图层透明度滑块
        ];

        opacityControls.forEach(control => { // 遍历配置，绑定每个图层的透明度事件
            const slider = document.getElementById(control.id); // 获取对应的滑块
            if (slider) { // 若滑块存在
                slider.addEventListener('input', (e) => { // 监听滑块输入事件（实时更新）
                    const value = parseFloat(e.target.value); // 获取滑块值（0-1之间）
                    const layer = this.getLayerByName(control.layerName); // 根据名称获取图层
                    if (layer) { // 若图层存在
                        layer.setOpacity(value); // 设置图层透明度
                    }
                    // 更新显示百分比
                    e.target.nextElementSibling.textContent = Math.round(value * 100) + '%'; // 显示透明度百分比
                });
            }
        });

        // 图层样式控制
        const styleControls = [ // 图层样式控制配置（控件ID、图层名称、样式类型）
            { 
                id: 'animal-points-color', 
                layerName: 'animal-points',
                type: 'color' // 颜色样式
            },
            { 
                id: 'animal-points-size', 
                layerName: 'animal-points',
                type: 'size' // 大小样式
            }
        ];

        styleControls.forEach(control => { // 遍历配置，绑定每个样式控件的事件
            const element = document.getElementById(control.id); // 获取对应的样式控件
            if (element) { // 若控件存在
                element.addEventListener('input', (e) => { // 监听控件输入事件（实时更新）
                    this.updateLayerStyle(control.layerName, control.type, e.target.value); // 调用更新图层样式方法
                    
                    // 更新预览
                    if (control.type === 'color') { // 若为颜色控件
                        e.target.nextElementSibling.style.backgroundColor = e.target.value; // 更新颜色预览块
                    } else if (control.type === 'size') { // 若为大小控件
                        document.getElementById('animal-points-size-value').textContent = e.target.value + 'px'; // 更新大小数值显示
                    }
                });
            }
        });

        // 图层组展开/收起
        document.querySelectorAll('.layer-group-title').forEach(title => { // 遍历所有图层组标题
            title.addEventListener('click', () => { // 绑定点击事件
                const group = title.closest('.layer-group'); // 获取当前标题所在的图层组容器
                group.classList.toggle('collapsed'); // 切换collapsed类（展开/收起图层组）
            });
        });

        // 图层控制面板折叠/展开
        const toggleButton = document.getElementById('toggle-layer-control'); // 获取图层控制面板折叠按钮
        if (toggleButton) { // 若按钮存在
            toggleButton.addEventListener('click', () => { // 绑定点击事件
                const panel = document.querySelector('.layer-control'); // 获取图层控制面板容器
                const icon = toggleButton.querySelector('i'); // 获取按钮内的图标
                
                if (panel.style.height === 'auto' || panel.style.height === '') { // 若当前为展开状态
                    panel.style.height = '40px'; // 设置面板高度为40px（仅显示标题）
                    panel.style.overflow = 'hidden'; // 隐藏溢出内容
                    icon.className = 'fas fa-chevron-down'; // 图标切换为向下箭头（表示可展开）
                } else { // 若当前为折叠状态
                    panel.style.height = 'auto'; // 恢复面板高度为自动（完全展开）
                    panel.style.overflow = 'visible'; // 显示所有内容
                    icon.className = 'fas fa-chevron-up'; // 图标切换为向上箭头（表示可折叠）
                }
            });
        }

        // 图层操作按钮
        document.querySelectorAll('.layer-action').forEach(button => { // 遍历所有图层操作按钮
            button.addEventListener('click', (e) => { // 绑定点击事件
                const layerId = button.dataset.layer; // 获取按钮的图层ID（data-layer属性）
                const action = button.dataset.action; // 获取按钮的操作类型（data-action属性）
                
                if (action === 'opacity') { // 若操作类型为透明度
                    this.toggleOpacityControl(layerId); // 调用切换透明度控制面板方法
                } else if (action === 'style') { // 若操作类型为样式
                    this.toggleStylePanel(layerId); // 调用切换样式面板方法
                }
            });
        });
    }

    // 根据名称获取图层
    getLayerByName(layerName) { // 根据图层名称从地图中查找并返回图层
        const layers = this.map.getLayers().getArray(); // 获取地图中所有图层的数组
        for (const layer of layers) { // 遍历所有图层
            if (layer.get('name') === layerName) { // 若图层名称匹配
                return layer; // 返回找到的图层
            }
        }
        return null; // 若未找到，返回null
    }

    // 更新图层样式
    updateLayerStyle(layerName, styleType, value) { // 更新指定图层的样式，接收图层名称、样式类型、值
        const layer = this.getLayerByName(layerName); // 根据名称获取图层
        if (!layer) return; // 若图层不存在，直接返回

        if (layerName === 'animal-points') { // 若为动物点图层
            const color = document.getElementById('animal-points-color').value; // 获取当前颜色值
            const size = parseInt(document.getElementById('animal-points-size').value); // 获取当前大小值（转换为整数）
            
            layer.setStyle(this.createAnimalPointStyle(color, size)); // 调用创建样式方法，设置新样式
        }
    }

    // 创建动物点样式
    createAnimalPointStyle(color, size) { // 创建动物点图层的样式，接收颜色和大小参数
        return new ol.style.Style({ // 返回样式对象
            image: new ol.style.Circle({ // 点要素为圆形
                radius: size, // 半径为传入的大小值
                fill: new ol.style.Fill({ // 填充样式
                    color: color // 填充色为传入的颜色值
                }),
                stroke: new ol.style.Stroke({ // 边框样式
                    color: 'rgba(255, 255, 255, 0.8)', // 白色半透明边框
                    width: 2 // 边框宽度2px
                })
            })
        });
    }

    // 切换透明度控制面板
    toggleOpacityControl(layerId) { // 切换指定图层的透明度控制面板显示/隐藏
        const opacityContainer = document.getElementById(layerId + '-opacity'); // 获取透明度控制面板容器
        // 隐藏其他面板
        document.querySelectorAll('.layer-opacity-container').forEach(container => { // 遍历所有透明度面板
            if (container.id !== layerId + '-opacity') { // 排除当前目标面板
                container.classList.remove('active'); // 隐藏其他面板
            }
        });
        // 隐藏样式面板
        document.querySelectorAll('.layer-style-panel').forEach(panel => { // 遍历所有样式面板
            panel.classList.remove('active'); // 隐藏所有样式面板
        });
        // 切换当前面板
        opacityContainer.classList.toggle('active'); // 切换当前目标面板的显示/隐藏（active类控制）
    }

    // 切换样式面板
    toggleStylePanel(layerId) { // 切换指定图层的样式面板显示/隐藏
        const stylePanel = document.getElementById(layerId + '-style'); // 获取样式面板容器
        if (stylePanel) { // 若样式面板存在
            // 隐藏其他面板
            document.querySelectorAll('.layer-style-panel').forEach(panel => { // 遍历所有样式面板
                if (panel.id !== layerId + '-style') { // 排除当前目标面板
                    panel.classList.remove('active'); // 隐藏其他面板
                }
            });
            // 隐藏透明度面板
            document.querySelectorAll('.layer-opacity-container').forEach(container => { // 遍历所有透明度面板
                container.classList.remove('active'); // 隐藏所有透明度面板
            });
            // 切换当前面板
            stylePanel.classList.toggle('active'); // 切换当前目标面板的显示/隐藏（active类控制）
        }else { // 若样式面板不存在
            alert('该图层的样式设置功能尚未实现'); // 弹出提示信息
        }
    }
}

// 初始化控件和图层管理器
const mapControls = new MapControlsManager(map); // 创建地图控件管理器实例，传入地图对象
const layerManager = new LayerManager(map); // 创建图层管理器实例，传入地图对象