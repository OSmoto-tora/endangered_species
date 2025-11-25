// 声明全局变量
let viewer; // Cesium地图实例对象
let cesiumInitialized = false; // Cesium地图初始化状态标识（true为已初始化）
let gaodeMap; // 高德地图实例对象（兼容旧逻辑）
let olMap; // OpenLayers地图实例对象（承载高德地图瓦片）
let currentMapType = 'cesium'; // 当前地图类型: 'cesium'（3D地图） 或 'gaode'（2D高德地图）
let currentSelectedSpecies = 'all'; // 当前选中的物种（默认"所有物种"）
let currentAnalysisResults = {}; // 存储当前分析结果（物种栖息地等数据）

// 添加加载指示器
function showLoadingIndicator() { // 显示地图加载中提示框
    const loadingDiv = document.createElement('div'); // 创建加载提示容器
    loadingDiv.id = 'cesiumLoadingIndicator'; // 设置容器ID
    // 内联样式设置加载框样式
    loadingDiv.style.cssText = ` 
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 20px 30px;
        border-radius: 8px;
        z-index: 9999;
        font-family: Arial, sans-serif; 
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
    `;
    loadingDiv.textContent = '地图加载中...'; // 设置提示文本
    document.body.appendChild(loadingDiv); // 将加载框添加到页面
}

function hideLoadingIndicator() { // 隐藏地图加载中提示框（带动画）
    const loadingDiv = document.getElementById('cesiumLoadingIndicator'); // 获取加载框元素
    if (loadingDiv) { // 若加载框存在
        // 添加淡出动画
        loadingDiv.style.transition = 'opacity 0.5s ease'; // 透明度过渡动画（0.5秒）
        loadingDiv.style.opacity = '0'; // 透明度设为0（淡出）
        setTimeout(() => loadingDiv.remove(), 500); // 0.5秒后移除元素（等待动画完成）
    }
}

// 导出报告功能
function exportReport() { // 导出物种分析报告为文本文件
    // 显示导出中的状态提示
    showNotification('正在生成报告...', 'info'); // 显示信息类通知
    
    // 模拟异步操作延迟，提高用户体验
    setTimeout(() => { // 延迟800毫秒执行（模拟生成报告耗时）
        try {
            // 检查FileSaver.js是否可用
            if (typeof saveAs !== 'function') { // 若未加载FileSaver.js（文件导出依赖）
                throw new Error('导出功能依赖的FileSaver.js未加载成功！'); // 抛出错误
            }
            
            // 获取分析结果内容（添加错误处理）
            let resultContent = '暂无分析数据'; // 默认分析结果文本
            const resultElement = document.querySelector('.analysis-result-content p'); // 获取分析结果DOM元素
            if (resultElement) { // 若元素存在
                resultContent = resultElement.textContent; // 读取分析结果文本
            }
            
            let recommendations = '暂无保护建议'; // 默认保护建议文本
            const recommendationElements = document.querySelectorAll('.analysis-result-content ul li'); // 获取保护建议列表项
            if (recommendationElements.length > 0) { // 若存在保护建议
                recommendations = Array.from(recommendationElements) // 转换NodeList为数组
                    .map(li => li.textContent) // 提取每个列表项文本
                    .join('\n- '); // 用换行和"-"拼接成字符串
            }
            
            // 构建报告内容
            const reportDate = new Date().toLocaleString('zh-CN'); // 获取当前时间（中文格式）
            let speciesName = '所有物种'; // 默认物种名称
            if (currentSelectedSpecies !== 'all') { // 若选中单个物种
                // 根据物种ID获取DOM元素
                const speciesElement = document.querySelector(`.filter-option[data-species="${currentSelectedSpecies}"]`); 
                if (speciesElement) { // 若元素存在
                    speciesName = speciesElement.textContent.trim(); // 读取并去除空格获取物种名称
                }
            }
            
            const reportContent = ` // 拼接报告完整内容
                中国濒危动物栖息地分析报告
                ==========================

                报告生成时间: ${reportDate}
                分析物种: ${speciesName}

                分析结果:
                ${resultContent}

                保护建议:
                - ${recommendations}

                ==========================
                此报告由中国濒危动物|栖息地可视化系统自动生成`;
            
            // 使用FileSaver保存文本文件
            const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' }); // 创建文本Blob对象（UTF-8编码）
            const filename = `${speciesName}_分析报告_${new Date().getTime()}.txt`; // 构建文件名（物种名+时间戳）
            saveAs(blob, filename); // 调用FileSaver保存文件
            
            // 显示成功提示
            showNotification('报告导出成功！', 'success'); // 显示成功类通知
        } catch (error) { // 捕获异常
            console.error('导出报告失败:', error); // 控制台打印错误信息
            showNotification('报告导出失败：' + error.message, 'error'); // 显示错误类通知（含错误信息）
        }
    }, 800);
}

// 应用到地图功能
function applyToMap() { // 将选中物种的分析结果可视化到地图
    // 显示加载状态
    showNotification('正在应用到地图...', 'info'); // 显示信息类通知
    
    try {
        // 获取当前选中的物种信息
        let speciesInfo = { name: '所有物种', center: [104.06, 30.67] }; // 默认物种信息（中心点为中国中部）
        
        // 根据不同物种设置不同的地图中心点
        const speciesLocations = { // 物种ID与对应栖息地中心点映射
            'panda': [103.0, 31.0], // 大熊猫 - 四川
            'golden_monkey': [102.0, 30.0], // 金丝猴 - 四川
            'tibetan_antelope': [89.0, 35.0], // 藏羚羊 - 青藏高原
            'crested_ibis': [107.0, 34.0], // 朱鹮 - 陕西
            'south_china_tiger': [113.0, 28.0], // 华南虎 - 湖南
            'white_baikal_seal': [112.0, 30.0], // 白鱀豚 - 长江
            'hainan_elds_deer': [109.0, 19.0], // 海南坡鹿 - 海南
            'alligator': [118.0, 30.0], // 扬子鳄 - 安徽
            'guizhou_monkey': [107.0, 27.0], // 黔金丝猴 - 贵州
            'hainan_gibbon': [109.0, 19.0] // 海南长臂猿 - 海南
        };
        
        if (currentSelectedSpecies !== 'all' && speciesLocations[currentSelectedSpecies]) { // 若选中单个物种且存在对应中心点
            speciesInfo.center = speciesLocations[currentSelectedSpecies]; // 更新物种中心点
            // 获取物种DOM元素
            const speciesElement = document.querySelector(`.filter-option[data-species="${currentSelectedSpecies}"]`); 
            if (speciesElement) { // 若元素存在
                speciesInfo.name = speciesElement.textContent.trim(); // 更新物种名称
            }
        }
        
        // 清除之前的地图标记
        clearMapMarkers(); // 清除地图上所有现有标记
        
        // 检查地图实例是否存在
        if (!viewer && !gaodeMap) { // 若Cesium和高德地图实例均未初始化
            throw new Error('地图实例未初始化'); // 抛出错误
        }
        
        // 根据当前分析结果在地图上添加标记
        if (currentMapType === 'cesium' && viewer) { // 若当前为Cesium地图且实例存在
            // Cesium地图实现 - 添加动画过渡效果
            viewer.camera.flyTo({ // 相机飞行到目标位置（带动画）
                // 目标位置（经度、纬度、高度1000公里）
                destination: Cesium.Cartesian3.fromDegrees(speciesInfo.center[0], speciesInfo.center[1], 1000000), 
                duration: 2, // 飞行动画持续时间（2秒）
                complete: function() { // 飞行完成后执行
                    // 添加中心点标记
                    const centerEntity = viewer.entities.add({ // 向Cesium添加中心点实体
                        name: `${speciesInfo.name}栖息地中心`, // 实体名称
                        position: Cesium.Cartesian3.fromDegrees(speciesInfo.center[0], speciesInfo.center[1]), // 实体位置（物种中心点）
                        point: { // 点样式配置
                            pixelSize: 12, // 像素大小（12px）
                            color: Cesium.Color.RED, // 颜色（红色）
                            outlineColor: Cesium.Color.WHITE, // 边框颜色（白色）
                            outlineWidth: 2 // 边框宽度（2px）
                        },
                        label: { // 标签样式配置
                            text: `${speciesInfo.name}重点区域`, // 标签文本
                            font: '14pt monospace', // 字体（14号等宽字体）
                            style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 填充+边框样式
                            outlineWidth: 2, // 标签边框宽度（2px）
                            verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐（底部）
                            pixelOffset: new Cesium.Cartesian2(0, -12) // 像素偏移（向上12px，避免遮挡点）
                        }
                    });
                    
                    // 添加栖息地范围多边形（模拟数据）
                    const rectangleCoordinates = [ // 栖息地范围矩形坐标（中心点向四周扩展）
                        Cesium.Cartesian3.fromDegrees(speciesInfo.center[0] - 1.0, speciesInfo.center[1] - 0.8), // 西南角
                        Cesium.Cartesian3.fromDegrees(speciesInfo.center[0] + 1.0, speciesInfo.center[1] - 0.8), // 东南角
                        Cesium.Cartesian3.fromDegrees(speciesInfo.center[0] + 1.0, speciesInfo.center[1] + 0.8), // 东北角
                        Cesium.Cartesian3.fromDegrees(speciesInfo.center[0] - 1.0, speciesInfo.center[1] + 0.8) // 西北角
                    ];
                    
                    const habitatPolygon = viewer.entities.add({ // 向Cesium添加栖息地范围多边形实体
                        name: `${speciesInfo.name}栖息地范围`, // 实体名称
                        polygon: { // 多边形样式配置
                            hierarchy: new Cesium.PolygonHierarchy(rectangleCoordinates), // 多边形顶点层级
                            material: new Cesium.ColorMaterialProperty(Cesium.Color.RED.withAlpha(0.2)), // 材质（红色半透明）
                            outline: true, // 显示边框
                            outlineColor: Cesium.Color.RED, // 边框颜色（红色）
                            outlineWidth: 2 // 边框宽度（2px）
                        }
                    });
                    
                    // 添加一些随机的栖息地点（逐步添加动画效果）
                    let addedCount = 0; // 已添加的随机点数量
                    const addPointInterval = setInterval(() => { // 定时添加随机点（每200毫秒一个）
                        if (addedCount >= 5) { // 若已添加5个点
                            clearInterval(addPointInterval); // 清除定时器
                            // 完成后显示成功提示
                            setTimeout(() => { // 延迟300毫秒显示（等待最后一个点渲染）
                                showNotification(`${speciesInfo.name}分析结果已应用到地图！`, 'success'); // 显示成功类通知
                            }, 300);
                            return; // 退出函数
                        }
                        
                        const randomLon = speciesInfo.center[0] + (Math.random() * 2 - 1) * 0.8; // 随机经度（中心点±0.8度）
                        const randomLat = speciesInfo.center[1] + (Math.random() * 2 - 1) * 0.6; // 随机纬度（中心点±0.6度）
                        
                        viewer.entities.add({ // 向Cesium添加随机栖息地点实体
                            position: Cesium.Cartesian3.fromDegrees(randomLon, randomLat), // 随机位置
                            point: { // 点样式配置
                                pixelSize: 6, // 像素大小（6px）
                                color: Cesium.Color.GREEN, // 颜色（绿色）
                                outlineColor: Cesium.Color.WHITE, // 边框颜色（白色）
                                outlineWidth: 1 // 边框宽度（1px）
                            }
                        });
                        
                        addedCount++; // 已添加数量+1
                    }, 200);
                }
            });
        } else if (currentMapType === 'gaode' && gaodeMap) { // 若当前为高德地图且实例存在
            // 高德地图实现
            // 添加动画过渡
            gaodeMap.setCenter(speciesInfo.center, true); // 设置地图中心点（带动画）
            gaodeMap.setZoom(7); // 设置地图缩放级别（7级，显示区域范围）
            
            // 延迟添加标记，确保地图已完成平移
            setTimeout(() => { // 延迟800毫秒执行（等待地图平移动画完成）
                // 添加栖息地范围多边形
                const bounds = new AMap.Bounds( // 创建高德地图边界对象
                    [speciesInfo.center[0] - 1.0, speciesInfo.center[1] - 0.8], // 西南角坐标
                    [speciesInfo.center[0] + 1.0, speciesInfo.center[1] + 0.8] // 东北角坐标
                );
                
                const rectangle = new AMap.Rectangle({ // 创建高德地图矩形覆盖物
                    bounds: bounds, // 绑定边界
                    strokeColor: '#ff0000', // 边框颜色（红色）
                    strokeWeight: 2, // 边框宽度（2px）
                    fillColor: 'rgba(255, 0, 0, 0.2)', // 填充色（红色半透明）
                    map: gaodeMap // 绑定到高德地图实例
                });
                
                // 添加中心点标记
                const centerMarker = new AMap.Marker({ // 创建高德地图点标记
                    position: speciesInfo.center, // 标记位置（物种中心点）
                    title: `${speciesInfo.name}栖息地中心`, // 鼠标悬浮提示文本
                    map: gaodeMap, // 绑定到高德地图实例
                    animation: 'AMAP_ANIMATION_BOUNCE' // 添加弹跳动画（增强视觉效果）
                });
                
                // 缩放至标记和多边形位置
                gaodeMap.setFitView([centerMarker, rectangle], false, [30, 30, 30, 30]); // 调整地图视野，适配标记和矩形（四周留30px边距）
                
                // 显示成功提示
                showNotification(`${speciesInfo.name}分析结果已应用到地图！`, 'success'); // 显示成功类通知
            }, 800);
        } else { // 若当前地图类型不支持（非Cesium/高德）
            // 如果不是Cesium或高德地图，显示警告
            showNotification('当前地图类型不支持可视化功能！', 'warning'); // 显示警告类通知
        }
    } catch (error) { // 捕获异常
        console.error('应用到地图失败:', error); // 控制台打印错误信息
        showNotification('应用到地图失败，请重试！', 'error'); // 显示错误类通知
    }
}

// 清除地图标记
function clearMapMarkers() { // 清除当前地图上所有自定义标记/覆盖物
    try {
        if (currentMapType === 'cesium' && viewer) { // 若当前为Cesium地图且实例存在
            viewer.entities.removeAll(); // 清除Cesium中所有实体（标记、多边形等）
        } else if (currentMapType === 'gaode' && gaodeMap) { // 若当前为高德地图且实例存在
            // 清除高德地图上的所有覆盖物，但保留基础图层
            gaodeMap.clearMap(); // 清除高德地图所有覆盖物（不影响底图）
        }
    } catch (error) { // 捕获异常
        console.error('清除地图标记失败:', error); // 控制台打印错误信息
        // 静默失败，不影响主流程（避免中断用户操作）
    }
}

// 显示通知
function showNotification(message, type = 'info') { // 显示全局通知提示（支持不同类型样式）
    try {
        // 移除之前的通知，避免堆积
        const oldNotifications = document.querySelectorAll('.notification'); // 获取所有旧通知
        oldNotifications.forEach(notif => notif.remove()); // 移除所有旧通知
        
        // 根据类型设置样式
        const typeStyles = { // 通知类型与背景色映射
            success: 'rgba(0, 128, 0, 0.9)', // 成功 - 深绿色
            error: 'rgba(255, 0, 0, 0.9)', // 错误 - 深红色
            warning: 'rgba(255, 165, 0, 0.9)', // 警告 - 橙色
            info: 'rgba(0, 123, 255, 0.9)' // 信息 - 深蓝色
        };
        
        // 创建通知元素
        const notification = document.createElement('div'); // 创建通知容器
        notification.className = 'notification'; // 设置通知类名（用于样式控制）
         // 内联样式设置通知框样式
        notification.style.cssText = `
            position: fixed;
            top: 80px; 
            right: 20px;
            background-color: ${typeStyles[type] || typeStyles.info};
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            z-index: 99999; 
            font-size: 14px;
            backdrop-filter: blur(10px);
            animation: slideIn 0.3s ease-out;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); 
        `;
        
        // 添加动画样式
        const style = document.createElement('style'); // 创建样式元素
        // 定义滑入动画
        // 初始状态（右侧外部，透明）
        // // 结束状态（正常位置，不透明）
        style.textContent = ` 
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; } 
                to { transform: translateX(0); opacity: 1; } 
            }
        `;
        document.head.appendChild(style); // 将动画样式添加到页面头部
        
        notification.textContent = message; // 设置通知文本
        document.body.appendChild(notification); // 将通知添加到页面
        
        // 3秒后移除通知
        setTimeout(() => { // 延迟3秒执行（通知显示时长）
            notification.style.animation = 'slideIn 0.3s ease-in reverse'; // 反向执行滑入动画（滑出）
            setTimeout(() => { // 延迟300毫秒执行（等待滑出动画完成）
                if (document.body.contains(notification)) { // 若通知仍存在于页面
                    document.body.removeChild(notification); // 移除通知元素
                }
            }, 300);
        }, 3000);
    } catch (error) { // 捕获异常（如样式创建失败）
        console.error('显示通知失败:', error); // 控制台打印错误信息
        // 降级方案：使用浏览器原生alert
        alert(message); // 弹出原生警告框显示消息（避免用户看不到通知）
    }
}

// 更新当前选中的物种
function updateSelectedSpecies(speciesId) { // 更新全局选中物种ID
    currentSelectedSpecies = speciesId; // 将传入的物种ID赋值给全局变量
    // 这里可以添加更新分析结果的逻辑
    console.log('选中的物种:', speciesId); // 控制台打印选中的物种ID（调试用）
}

// 优化地图初始化
function initializeMap() { // 地图初始化主函数（整合Cesium、高德地图初始化及事件绑定）
    console.log('DOM加载完成，开始初始化Cesium...'); // 控制台打印初始化日志
    
    // 显示加载指示器
    showLoadingIndicator(); // 显示地图加载提示
    
    // 初始化按钮事件
    function setupButtonEvents() { // 绑定导出报告、应用到地图按钮的点击事件（含防抖）
        try {
            const exportButton = document.getElementById('exportReportButton'); // 获取导出报告按钮
            const applyButton = document.getElementById('applyToMapButton'); // 获取应用到地图按钮
            
            if (exportButton) { // 若导出按钮存在
                // 添加防抖效果，防止重复点击
                let exportTimeout; // 防抖定时器
                exportButton.addEventListener('click', function(e) { // 绑定点击事件
                    e.preventDefault(); // 阻止默认行为（若按钮为a标签等）
                    clearTimeout(exportTimeout); // 清除之前的定时器（防抖核心）
                    exportTimeout = setTimeout(() => { // 延迟100毫秒执行（防抖间隔）
                        // 临时禁用按钮
                        const originalText = this.textContent; // 保存按钮原始文本
                        this.disabled = true; // 禁用按钮（防止重复点击）
                        this.textContent = '导出中...'; // 更新按钮文本（提示状态）
                        
                        // 执行导出功能
                        exportReport(); // 调用导出报告函数
                        
                        // 1.5秒后恢复按钮状态
                        setTimeout(() => { // 延迟1.5秒执行（确保导出逻辑完成）
                            this.disabled = false; // 启用按钮
                            this.textContent = originalText; // 恢复原始文本
                        }, 1500);
                    }, 100);
                });
            }
            
            if (applyButton) { // 若应用到地图按钮存在
                // 添加防抖效果，防止重复点击
                let applyTimeout; // 防抖定时器
                applyButton.addEventListener('click', function(e) { // 绑定点击事件
                    e.preventDefault(); // 阻止默认行为（若按钮为a标签等）
                    clearTimeout(applyTimeout); // 清除之前的定时器（防抖核心）
                    applyTimeout = setTimeout(() => { // 延迟100毫秒执行（防抖间隔）
                        // 临时禁用按钮
                        const originalText = this.textContent; // 保存按钮原始文本
                        this.disabled = true; // 禁用按钮（防止重复点击）
                        this.textContent = '应用中...'; // 更新按钮文本（提示状态）
                        
                        // 执行应用到地图功能
                        applyToMap(); // 调用应用到地图函数
                        
                        // 1.5秒后恢复按钮状态
                        setTimeout(() => { // 延迟1.5秒执行（确保应用逻辑完成）
                            this.disabled = false; // 启用按钮
                            this.textContent = originalText; // 恢复原始文本
                        }, 1500);
                    }, 100);
                });
            }
        } catch (error) { // 捕获异常
            console.error('设置按钮事件失败:', error); // 控制台打印错误信息
        }
    }
    setupButtonEvents(); // 调用按钮事件绑定函数
    
    // 初始化物种选择事件
    document.querySelectorAll('.filter-option').forEach(option => { // 遍历所有物种选择选项
        option.addEventListener('click', function() { // 绑定点击事件
            const speciesId = this.getAttribute('data-species'); // 获取选项的物种ID（data-species属性）
            updateSelectedSpecies(speciesId); // 调用更新选中物种函数
        });
    });
    
    // 等待一小段时间确保所有DOM元素都已渲染
    setTimeout(function() { // 延迟100毫秒执行（确保页面DOM完全加载）
        // 检查并确保cesiumContainer元素存在
        let container = document.getElementById('cesiumContainer'); // 获取Cesium地图容器
        if (!container) { // 若容器不存在
            console.warn('cesiumContainer元素未找到，创建默认容器...'); // 控制台打印警告
            // 创建一个临时的容器元素
            container = document.createElement('div'); // 创建div元素
            container.id = 'cesiumContainer'; // 设置容器ID
            container.style.width = '100%'; // 宽度100%
            container.style.height = '80vh'; // 高度80%视口高度
            container.style.backgroundColor = '#000'; // 背景色黑色（Cesium默认背景）
            container.style.position = 'relative'; // 相对定位（用于子元素定位）
            document.body.appendChild(container); // 将容器添加到页面
        }
        
        try {
            // 性能优化配置
            Cesium.Ion.defaultAccessToken = ''; // 初始化Cesium Ion访问令牌（后续会覆盖）
            Cesium.RequestScheduler.maximumRequestsPerServer = 10; // 限制单服务器最大并发请求数（优化性能）
            
            console.log('创建Cesium Viewer实例...'); // 控制台打印日志
            // 使用用户指定的配置
            // 设置有效Cesium Ion访问令牌（用于加载地形/影像）
            Cesium.Ion.defaultAccessToken='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiIyY2Q4MGRhMS0zYzgzLTQ4ZDgtOGE5Ni00NWQ0N2Q1OTIyZGUiLCJpZCI6MzU0MzA5LCJpYXQiOjE3NjE1NDYzNjN9.8HIV9-RNY_VpamiRRyWXP9fSxZ7mNwufgC99bIe6Gnc'; 
            
            viewer = new Cesium.Viewer(container, { // 创建Cesium Viewer实例（核心3D地图对象）
                terrainProvider: Cesium.createWorldTerrain(), // 启用全球地形（增强3D效果）
                animation: false, // 动画控件
                geocoder: false, // 隐藏地理编码控件（搜索框）
                cesiumWidget: false, // 禁用Cesium Widget（简化配置）
                fullscreenButton: false, // 隐藏全屏按钮
                homeButton: false, // 隐藏主页按钮
                sceneModePicker: true, // 场景模式选择器（2D/3D切换）
                timeline: false, // 隐藏时间轴控件
                navigationHelpButton: false, // 隐藏导航帮助按钮
                baseLayerPicker: true // 底图选择器
            });
            
            // 进一步性能优化
            viewer.scene.globe.enableLighting = false; // 禁用全球光照（提升性能）
            viewer.scene.fxaa = true; // 启用FXAA抗锯齿（提升视觉效果）
            viewer.resolutionScale = window.devicePixelRatio; // 适配设备像素比（高清屏幕优化）
            
            console.log('Cesium初始化成功'); // 控制台打印成功日志
            cesiumInitialized = true; // 更新Cesium初始化状态为true
            
            // 设置初始视图为中国
            viewer.camera.setView({ // 设置相机初始视角
                destination: Cesium.Cartesian3.fromDegrees(104.0668, 30.6594, 4000000), // 目标位置（中国中部，高度4000公里）
                orientation: { // 相机朝向
                    heading: Cesium.Math.toRadians(0), // 水平朝向（0弧度=正北）
                    pitch: Cesium.Math.toRadians(-60), // 俯仰角（-60弧度=向下看）
                    roll: 0.0 // 翻滚角（0=水平）
                }
            });
            
            // 添加环境光
            viewer.scene.light = new Cesium.DirectionalLight({ // 创建方向光（增强3D场景亮度）
                direction: new Cesium.Cartesian3(-0.5, -0.5, -1.0), // 光线方向
                color: Cesium.Color.WHITE, // 光线颜色（白色）
                intensity: 1.2 // 光线强度
            });
            
            // 隐藏加载指示器
            hideLoadingIndicator(); // 隐藏地图加载提示
            
            // 初始化高德地图（备用）
            initializeGaodeMap(); // 调用高德地图初始化函数（2D地图备用）
            
            // 延迟执行init函数，确保所有必要的变量都已初始化
            setTimeout(function() { // 延迟200毫秒执行（确保Cesium和高德地图均初始化完成）
                if (typeof init === 'function') { // 若存在init函数（外部业务初始化函数）
                    console.log('开始初始化应用程序...'); // 控制台打印日志
                    init(); // 调用外部init函数（初始化业务逻辑）
                    console.log('应用程序初始化完成'); // 控制台打印成功日志
                } else {
                    console.warn('找不到init()函数'); // 控制台打印警告（若未定义init函数）
                }
            }, 200);
            
        } catch (error) { // 捕获Cesium初始化异常
            console.error('Cesium初始化错误:', error); // 控制台打印错误信息
            hideLoadingIndicator(); // 隐藏加载提示
            
            // 显示友好错误信息
            const errorDiv = document.createElement('div'); // 创建错误提示容器
            // 内联样式设置错误提示框样式
            errorDiv.style.cssText = ` 
                position: fixed; 
                top: 50%; 
                left: 50%;
                transform: translate(-50%, -50%); 
                background: rgba(220, 53, 69, 0.9);
                color: white;
                padding: 20px;
                border-radius: 8px; 
                z-index: 9999; 
                font-family: Arial, sans-serif;
                max-width: 80%; 
                text-align: center; 
            `;
            errorDiv.textContent = '地图加载失败，请刷新页面重试。'; // 错误提示文本
            document.body.appendChild(errorDiv); // 将错误提示添加到页面
        }
    }, 100);
}

// 窗口大小变化时重新调整
window.addEventListener('resize', function() { // 监听窗口大小变化事件
    if (viewer) { // 若Cesium实例存在
        viewer.resize(); // 调整Cesium视图大小（适配窗口变化）
    }
});

// 初始化高德地图
function initializeGaodeMap() { // 初始化高德地图（基于OpenLayers加载高德瓦片）
    try {
        // 创建高德地图图层（OpenLayers瓦片图层）
        const gaodeMapLayer = new ol.layer.Tile({ // 创建OpenLayers瓦片图层
            title: "高德地图", // 图层标题
            source: new ol.source.XYZ({ // XYZ瓦片数据源（高德地图瓦片地址）
                url: 'http://wprd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}', // 高德地图瓦片URL模板
                wrapX: false // 禁用X轴方向瓦片重复（避免地图横向重复）
            })
        });
        
        // 实例化OpenLayers地图并加载高德地图
        olMap = new ol.Map({ // 创建OpenLayers地图实例（承载高德瓦片）
            target: 'gaodeMapContainer', // 地图容器ID（页面需存在该元素）
            layers: [gaodeMapLayer], // 加载高德地图瓦片图层
            view: new ol.View({ // 地图视图配置
                center: [104.06, 30.65], // 初始中心点（中国中部经纬度）
                projection: 'EPSG:4326', // 坐标系（WGS84经纬度坐标系）
                zoom: 4, // 初始缩放级别（4级，显示全国范围）
                maxZoom: 18 // 最大缩放级别（18级，支持街道级视图）
            })
        });
        
        console.log('高德地图初始化成功'); // 控制台打印成功日志
    } catch (error) { // 捕获异常
        console.error('高德地图初始化错误:', error); // 控制台打印错误信息
    }
}

// 页面卸载前清理资源
window.addEventListener('beforeunload', function() { // 监听页面卸载事件（关闭/刷新页面）
    if (viewer) { // 若Cesium实例存在
        viewer.destroy(); // 销毁Cesium实例（释放内存）
        viewer = null; // 置空变量（避免内存泄漏）
    }
});

// 切换地图类型
function toggleMapType() { // 切换地图类型（Cesium 3D ↔ 高德2D）
    const cesiumContainer = document.getElementById('cesiumContainer'); // 获取Cesium地图容器
    const gaodeMapContainer = document.getElementById('gaodeMapContainer'); // 获取高德地图容器
    const toggleButton = document.getElementById('toggleMapType'); // 获取地图切换按钮
    
    if (currentMapType === 'cesium') { // 若当前为Cesium地图
        // 切换到高德地图
        cesiumContainer.style.display = 'none'; // 隐藏Cesium容器
        gaodeMapContainer.style.display = 'block'; // 显示高德地图容器
        currentMapType = 'gaode'; // 更新当前地图类型为高德
        
        // 同步地图视角
        if (viewer && olMap) { // 若两个地图实例均存在
            const cesiumPosition = viewer.camera.positionCartographic; // 获取Cesium相机位置（弧度）
            const longitude = Cesium.Math.toDegrees(cesiumPosition.longitude); // 弧度转角度（经度）
            const latitude = Cesium.Math.toDegrees(cesiumPosition.latitude); // 弧度转角度（纬度）
            
            olMap.getView().setCenter([longitude, latitude]); // 将高德地图中心点同步为Cesium当前中心点
            
            // 根据Cesium的高度估算OpenLayers的缩放级别
            const height = cesiumPosition.height; // Cesium相机高度（米）
            let zoomLevel = 4; // 默认缩放级别（4级）
            if (height < 100000) zoomLevel = 8; // 高度<100公里 → 8级
            if (height < 50000) zoomLevel = 10; // 高度<50公里 → 10级
            if (height < 20000) zoomLevel = 12; // 高度<20公里 → 12级
            if (height < 10000) zoomLevel = 14; // 高度<10公里 → 14级
            if (height < 5000) zoomLevel = 16; // 高度<5公里 → 16级
            
            olMap.getView().setZoom(zoomLevel); // 将高德地图缩放级别同步为估算值
        }
        
        console.log('已切换到高德地图'); // 控制台打印日志
        
        // 添加高德地图上的动物数据标记
        addAnimalMarkersToGaodeMap(); // 调用向高德地图添加动物标记的函数
    } else { // 若当前为高德地图
        // 切换到Cesium地图
        cesiumContainer.style.display = 'block'; // 显示Cesium容器
        gaodeMapContainer.style.display = 'none'; // 隐藏高德地图容器
        currentMapType = 'cesium'; // 更新当前地图类型为Cesium
        
        // 同步地图视角
        if (viewer && olMap) { // 若两个地图实例均存在
            const olCenter = olMap.getView().getCenter(); // 获取高德地图当前中心点（经纬度）
            const olZoom = olMap.getView().getZoom(); // 获取高德地图当前缩放级别
            
            // 估算合适的高度
            let height = 1000000; // 默认高度（1000公里）
            if (olZoom >= 16) height = 2000; // 缩放级别≥16 → 2公里
            else if (olZoom >= 14) height = 5000; // 缩放级别≥14 → 5公里
            else if (olZoom >= 12) height = 10000; // 缩放级别≥12 → 10公里
            else if (olZoom >= 10) height = 20000; // 缩放级别≥10 → 20公里
            else if (olZoom >= 8) height = 50000; // 缩放级别≥8 → 50公里
            else if (olZoom >= 6) height = 100000; // 缩放级别≥6 → 100公里
            
            viewer.camera.flyTo({ // Cesium相机飞行到同步位置
                destination: Cesium.Cartesian3.fromDegrees(olCenter[0], olCenter[1], height), // 目标位置（高德中心点+估算高度）
                duration: 0.5 // 飞行动画持续时间（0.5秒）
            });
        }
        
        console.log('已切换到Cesium地图'); // 控制台打印日志
    }
}

// 为高德地图添加动物标记
function addAnimalMarkersToGaodeMap() { // 向高德地图（OpenLayers）添加动物分布标记
    try {
        if (!olMap || !animalsData) return; // 若OpenLayers实例或动物数据不存在，直接返回
        
        // 清除现有标记
        const vectorLayer = olMap.getLayers().getArray().find(layer => layer.get('name') === 'animalMarkers'); // 查找已存在的动物标记图层
        if (vectorLayer) { // 若存在
            olMap.removeLayer(vectorLayer); // 移除该图层（避免重复添加）
        }
        
        // 创建新的矢量层
        const animalFeatures = []; // 存储动物标记要素的数组
        
        // 动物类型到颜色的映射（根据濒危等级区分颜色）
        const animalTypeColors = {
            'VU': 'rgba(255, 159, 64, 0.8)',  // 易危 - 橙色
            'EN': 'rgba(255, 99, 132, 0.8)',  // 濒危 - 红色
            'CR': 'rgba(153, 102, 255, 0.8)', // 极危 - 紫色
            'NT': 'rgba(54, 162, 235, 0.8)',  // 近危 - 蓝色
            'LC': 'rgba(75, 192, 192, 0.8)'   // 无危 - 绿色
        };
        
        // 为每种动物添加标记
        animalsData.forEach(animal => { // 遍历动物数据数组
            if (!animal || !animal.coordinates || !Array.isArray(animal.coordinates)) return; // 若动物数据/坐标无效，跳过
            
            animal.coordinates.forEach(coord => { // 遍历该动物的所有分布坐标
                if (!coord || typeof coord.lng !== 'number' || typeof coord.lat !== 'number') return; // 若坐标无效，跳过
                
                try {
                    // 使用坐标转换将经纬度转换为地图投影坐标
                    const transformedCoord = ol.proj.fromLonLat([coord.lng, coord.lat], olMap.getView().getProjection()); // 将WGS84经纬度转换为地图当前投影坐标
                    
                    // 创建点特征
                    const feature = new ol.Feature({ // 创建OpenLayers要素（点）
                        geometry: new ol.geom.Point(transformedCoord), // 几何对象（点坐标）
                        name: animal.name, // 动物名称（属性）
                        type: 'animal', // 类型（属性）
                        level: animal.level, // 濒危等级（属性）
                        scientificName: animal.scientificName, // 学名（属性）
                        habitat: animal.habitat // 栖息地（属性）
                    });
                    
                    // 获取动物对应级别的颜色，默认为蓝色
                    const markerColor = animalTypeColors[animal.level] || 'rgba(54, 162, 235, 0.8)'; // 根据濒危等级取颜色，默认蓝色
                    
                    // 设置样式
                    feature.setStyle(new ol.style.Style({ // 为要素设置样式
                        image: new ol.style.Circle({ // 点样式（圆形）
                            radius: 8, // 半径（8px）
                            fill: new ol.style.Fill({ color: markerColor }), // 填充色（按濒危等级）
                            stroke: new ol.style.Stroke({ color: '#fff', width: 2 }) // 边框（白色，2px）
                        }),
                        text: new ol.style.Text({ // 文本标签（显示动物名称）
                            text: animal.name, // 标签文本（动物名称）
                            offsetY: -15, // 垂直偏移（向上15px，避免遮挡点）
                            fill: new ol.style.Fill({ color: '#fff' }), // 文本填充色（白色）
                            stroke: new ol.style.Stroke({ color: '#000', width: 2 }) // 文本边框（黑色，2px，增强可读性）
                        })
                    }));
                    
                    animalFeatures.push(feature); // 将要素添加到数组
                } catch (err) { // 捕获单个坐标处理异常
                    console.warn(`处理动物坐标时出错: ${err.message}`); // 控制台打印警告（不中断整体流程）
                }
            });
        });
        
        // 创建矢量源和图层
        const vectorSource = new ol.source.Vector({ // 创建矢量数据源
            features: animalFeatures // 绑定所有动物要素
        });
        
        const newVectorLayer = new ol.layer.Vector({ // 创建矢量图层
            source: vectorSource, // 绑定数据源
            name: 'animalMarkers', // 图层名称（用于后续清除）
            zIndex: 100 // 层级（100，确保显示在底图之上）
        });
        
        olMap.addLayer(newVectorLayer); // 将动物标记图层添加到OpenLayers地图
        console.log('已在高德地图上添加动物标记'); // 控制台打印成功日志
    } catch (error) { // 捕获整体异常
        console.error('添加动物标记出错:', error); // 控制台打印错误信息
    }
}

// 添加地图切换按钮的事件监听
function setupMapToggle() { // 绑定地图切换按钮的点击事件
    const toggleButton = document.getElementById('toggleMapType'); // 获取地图切换按钮
    if (toggleButton) { // 若按钮存在
        toggleButton.addEventListener('click', toggleMapType); // 绑定点击事件（调用切换地图类型函数）
    }
}

// 确保DOM加载完成后再初始化
if (document.readyState === 'loading') { // 若文档正在加载中
    document.addEventListener('DOMContentLoaded', function() { // 监听DOM加载完成事件
        initializeMap(); // 初始化地图
        setupMapToggle(); // 绑定地图切换按钮事件
    });
} else { // 若DOM已加载完成
    // DOM已经加载完成，立即初始化
    initializeMap(); // 初始化地图
    setupMapToggle(); // 绑定地图切换按钮事件
}

// 动物数据
const animalsData = [ // 动物数据数组（存储所有动物的详细信息）
    {
        id: 'giant_panda', // 动物唯一ID
        name: '大熊猫', // 中文名称
        scientificName: 'Ailuropoda melanoleuca', // 学名
        level: 'VU', // 濒危等级（VU=易危）
        levelName: '易危', // 濒危等级中文名称
        habitat: '森林', // 栖息地类型
        distribution: '四川、陕西、甘肃', // 分布区域
        type: '哺乳动物', // 动物类型
        coordinates: [ // 分布坐标数组（经纬度）
            { lat: 32.7667, lng: 103.8333 }, // 卧龙
            { lat: 33.2000, lng: 104.1500 }, // 唐家河
            { lat: 33.8833, lng: 107.7833 }  // 佛坪
        ],
        population: '野外约1800只', // 种群数量
        habitatArea: '25,000 km²', // 栖息地面积
        conservationMeasures: '12个自然保护区', // 保护措施
        threats: [ // 面临威胁
            '栖息地碎片化',
            '竹子周期性开花枯死',
            '人类活动干扰'
        ],
        description: '大熊猫是中国特有的珍稀物种，主要分布于四川、陕西和甘肃的高山竹林中。由于栖息地碎片化和人类活动干扰，野生大熊猫数量曾一度下降，经过多年保护，种群数量有所回升。', // 物种描述
        story: '作为全球生物多样性保护的旗舰物种，大熊猫的复兴堪称"教科书级案例"。根据全国大熊猫数量调查和中国四次野外大熊猫调查数据显示，我国圈养大熊猫数量从1990年的104只攀升至2025年的757只，增幅达628%；野外种群从1988年的1114只增至1900余只。这背后是国家公园体系的强力支撑：覆盖川陕甘72%大熊猫栖息地的保护网络，将破碎化林地连成生命廊道。', // 保护故事
        image: './image/大熊猫.jpg', // 图片路径
        habitatChange: { // 栖息地面积变化（单位：相对值）
            '1980': 100,
            '1990': 90,
            '2000': 85,
            '2010': 95,
            '2020': 110,
            '2025': 120
        },
        populationHistory: { // 种群数量变化
            '1980': 1100,
            '1990': 1200,
            '2000': 1600,
            '2010': 1750,
            '2020': 1800,
            '2025': 1850
        },
        migrationRoutes: [ // 迁徙路线
            {
                name: '季节性迁移', // 迁移路线名称
                points: [ // 迁移路线坐标点
                    { lat: 32.7667, lng: 103.8333 },
                    { lat: 32.9667, lng: 104.0333 },
                    { lat: 33.1667, lng: 104.2333 }
                ],
                season: '春季', // 迁移季节
                distance: '约100公里', // 迁移距离
                threats: [ // 迁移路线面临的威胁
                    { lat: 32.8667, lng: 103.9333, type: '道路', level: '中' },
                    { lat: 33.0667, lng: 104.1333, type: '农田', level: '低' }
                ]
            }
        ]
    },
    // 以下动物代码与上同
    {
        id: 'golden_snub_nosed_monkey',
        name: '金丝猴',
        scientificName: 'Rhinopithecus roxellana',
        level: 'EN',
        levelName: '濒危',
        habitat: '森林',
        distribution: '四川、陕西、湖北、甘肃',
        type: '哺乳动物',
        coordinates: [
            { lat: 33.2000, lng: 108.8000 }, // 神农架
            { lat: 32.7000, lng: 104.1000 }, // 唐家河
            { lat: 33.8000, lng: 107.8000 }  // 佛坪
        ],
        population: '野外约20000只',
        habitatArea: '30,000 km²',
        conservationMeasures: '8个自然保护区',
        threats: [
            '栖息地丧失',
            '偷猎',
            '人类活动干扰'
        ],
        description: '金丝猴是中国特有的珍稀灵长类动物，主要分布于四川、陕西、湖北和甘肃的高山森林中。由于栖息地破坏和偷猎，其数量曾大幅下降，目前通过保护措施，种群数量有所恢复。',
        story: '金丝猴的保护历程展示了从濒危到恢复的艰难过程。20世纪80年代，由于栖息地破坏和偷猎，金丝猴数量锐减至不足5000只。通过建立自然保护区、加强执法和栖息地恢复项目，到2025年，野外种群已恢复至约20000只。然而，栖息地碎片化仍然是主要威胁，需要进一步加强生态廊道建设。',
        image: './image/川金丝猴.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 85,
            '2000': 75,
            '2010': 80,
            '2020': 90,
            '2025': 95
        },
        populationHistory: {
            '1980': 5000,
            '1990': 8000,
            '2000': 12000,
            '2010': 16000,
            '2020': 18000,
            '2025': 20000
        },
        migrationRoutes: [
            {
                name: '垂直迁移',
                points: [
                    { lat: 33.2000, lng: 108.8000 },
                    { lat: 33.2500, lng: 108.8500 },
                    { lat: 33.3000, lng: 108.9000 }
                ],
                season: '夏季',
                distance: '约50公里',
                threats: [
                    { lat: 33.2200, lng: 108.8200, type: '旅游区', level: '高' },
                    { lat: 33.2700, lng: 108.8700, type: '道路', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'tibetan_antelope',
        name: '藏羚羊',
        scientificName: 'Pantholops hodgsonii',
        level: 'NT',
        levelName: '近危',
        habitat: '草原',
        distribution: '青海、西藏、新疆',
        type: '哺乳动物',
        coordinates: [
            { lat: 35.0000, lng: 92.0000 }, // 可可西里
            { lat: 34.5000, lng: 89.5000 }, // 羌塘
            { lat: 36.0000, lng: 94.0000 }  // 阿尔金山
        ],
        population: '野外约75000只',
        habitatArea: '800,000 km²',
        conservationMeasures: '5个自然保护区',
        threats: [
            '偷猎',
            '栖息地破坏',
            '气候变化'
        ],
        description: '藏羚羊是青藏高原特有的珍稀物种，主要分布于青海、西藏和新疆的高原草原和荒漠地区。由于非法盗猎（为获取其绒毛制作沙图什披肩），其数量曾急剧下降，目前通过严格保护，种群数量显著回升。',
        story: '藏羚羊的保护是中国野生动物保护史上的一个里程碑。20世纪90年代，由于非法盗猎，藏羚羊数量从百万只锐减至不足75000只。通过建立自然保护区、加强反偷猎巡逻和国际合作，到2025年，种群数量已恢复至约75000只。2021年，藏羚羊的保护级别从"濒危"下调至"近危"，成为濒危物种保护的成功案例。',
        image: './image/藏羚羊.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 40,
            '2010': 70,
            '2020': 90,
            '2025': 95
        },
        populationHistory: {
            '1980': 1000000,
            '1990': 75000,
            '2000': 75000,
            '2010': 150000,
            '2020': 65000,
            '2025': 75000
        },
        migrationRoutes: [
            {
                name: '繁殖迁徙',
                points: [
                    { lat: 35.0000, lng: 92.0000 },
                    { lat: 34.8000, lng: 91.5000 },
                    { lat: 34.6000, lng: 91.0000 }
                ],
                season: '夏季',
                distance: '约300公里',
                threats: [
                    { lat: 34.9000, lng: 91.7500, type: '偷猎风险区', level: '高' },
                    { lat: 34.7000, lng: 91.2500, type: '铁路', level: '中' }
                ]
            }
        ]
    },
    {
        // 鸟类（Birds）
        id: 'crested_ibis',
        name: '朱鹮',
        scientificName: 'Nipponia nippon',
        level: 'EN',
        levelName: '濒危',
        habitat: '湿地',
        distribution: '陕西、河南、浙江',
        type: '鸟类',
        coordinates: [
            { lat: 33.2200, lng: 107.5500 }, // 洋县
            { lat: 33.0000, lng: 112.5000 }, // 淅川
            { lat: 30.5000, lng: 119.9000 }  // 德清
        ],
        population: '野外约7000只',
        habitatArea: '15,000 km²',
        conservationMeasures: '6个自然保护区',
        threats: [
            '栖息地丧失',
            '农药使用',
            '环境污染'
        ],
        description: '朱鹮曾广泛分布于东亚地区，20世纪80年代仅存7只野生个体，经过多年保护，目前种群数量已显著增加。朱鹮主要栖息于湿地、稻田和河流附近，以小鱼、泥鳅和昆虫为食。',
        story: '朱鹮的保护被誉为"东方凤凰的重生"。1981年，在陕西洋县姚家沟发现仅存的7只野生朱鹮，这一发现引发了全国范围的保护行动。通过建立自然保护区、开展人工繁育和野化放归项目，到2025年，朱鹮种群已突破7000只，分布范围从陕西扩展到河南、浙江等地。朱鹮的保护成功展示了濒危物种拯救的可能性。',
        image: './image/朱鹮.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 120,
            '2010': 180,
            '2020': 250,
            '2025': 300
        },
        populationHistory: {
            '1980': 7,
            '1990': 100,
            '2000': 500,
            '2010': 2000,
            '2020': 5000,
            '2025': 7000
        },
        migrationRoutes: [
            {
                name: '越冬迁徙',
                points: [
                    { lat: 33.2200, lng: 107.5500 },
                    { lat: 33.1000, lng: 108.5000 },
                    { lat: 33.0000, lng: 112.5000 }
                ],
                season: '冬季',
                distance: '约500公里',
                threats: [
                    { lat: 33.1500, lng: 108.0000, type: '农田', level: '中' },
                    { lat: 33.0500, lng: 110.0000, type: '城市扩张', level: '高' }
                ]
            }
        ]
    },
    {
        id: 'south_china_tiger',
        name: '华南虎',
        scientificName: 'Panthera tigris amoyensis',
        level: 'CR',
        levelName: '极危',
        habitat: '森林',
        distribution: '湖南、江西、广东（野外灭绝）',
        type: '哺乳动物',
        coordinates: [
            { lat: 26.5000, lng: 111.5000 }, // 湖南
            { lat: 26.8000, lng: 115.9000 }, // 江西
            { lat: 23.1000, lng: 113.3000 }  // 广东
        ],
        population: '野外灭绝，人工繁育约200只',
        habitatArea: '0 km² (野外)',
        conservationMeasures: '6个人工繁育基地',
        threats: [
            '栖息地丧失',
            '过度捕猎',
            '种群过小'
        ],
        description: '华南虎是中国特有的虎亚种，曾广泛分布于华南地区的山林中。由于栖息地破坏和过度捕猎，华南虎已被宣布野外灭绝，目前仅存于动物园和繁育中心。',
        story: '华南虎的故事是野生动物保护的一个警示。20世纪50年代，华南虎数量约有2000只，但由于栖息地破坏和"打虎运动"，到1999年，野外种群已不足10只。2007年，华南虎被宣布野外灭绝。目前，通过人工繁育项目，全球约有200只华南虎存活于动物园和繁育中心。野化训练和栖息地恢复项目正在进行中，希望有朝一日能让华南虎重返自然。',
        image: './image/华南虎.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 50,
            '2000': 20,
            '2010': 10,
            '2020': 5,
            '2025': 5
        },
        populationHistory: {
            '1980': 100,
            '1990': 50,
            '2000': 20,
            '2010': 0,
            '2020': 0,
            '2025': 0
        },
        migrationRoutes: []
    },
    {
        id: 'white_baikal_seal',
        name: '白鱀豚',
        scientificName: 'Lipotes vexillifer',
        level: 'CR',
        levelName: '极危（功能性灭绝）',
        habitat: '河流',
        distribution: '长江中下游',
        type: '哺乳动物',
        coordinates: [
            { lat: 30.5000, lng: 112.9000 }, // 洞庭湖
            { lat: 30.6000, lng: 114.3000 }, // 武汉
            { lat: 31.2000, lng: 121.5000 }  // 上海
        ],
        population: '功能性灭绝',
        habitatArea: '1,500 km²',
        conservationMeasures: '栖息地保护、水质改善',
        threats: [
            '栖息地破坏',
            '水污染',
            '航运干扰'
        ],
        description: '白鱀豚是中国特有的淡水豚类，仅分布于长江中下游。由于栖息地破坏、水污染和航运干扰，白鱀豚数量急剧下降，2007年被宣布功能性灭绝，目前已多年未观察到野生个体。',
        story: '白鱀豚的命运是长江生态系统恶化的缩影。20世纪80年代，白鱀豚数量约有400只，但由于长江航运繁忙、水污染严重和栖息地破坏，到2006年，最后一次大规模调查未能发现任何野生个体。2007年，白鱀豚被宣布功能性灭绝。尽管近年来有零星的目击报告，但尚未得到证实。白鱀豚的故事提醒我们保护淡水生态系统的紧迫性。',
        image: './image/白鱀豚.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 20,
            '2010': 5,
            '2020': 1,
            '2025': 0
        },
        populationHistory: {
            '1980': 400,
            '1990': 200,
            '2000': 50,
            '2010': 0,
            '2020': 0,
            '2025': 0
        },
        migrationRoutes: []
    },
    {
        id: 'hainan_elds_deer',
        name: '海南坡鹿',
        scientificName: 'Cervus eldi hainanus',
        level: 'CR',
        levelName: '极危',
        habitat: '草原',
        distribution: '海南',
        type: '哺乳动物',
        coordinates: [
            { lat: 19.1000, lng: 108.7000 }, // 东方
            { lat: 19.4000, lng: 109.4000 }  // 白沙
        ],
        population: '野外约600只',
        habitatArea: '1,000 km²',
        conservationMeasures: '3个自然保护区',
        threats: [
            '栖息地丧失',
            '偷猎',
            '人类活动干扰'
        ],
        description: '海南坡鹿是海南特有的鹿种，主要栖息于稀树草原和灌木林中。由于栖息地破坏和偷猎，海南坡鹿曾濒临灭绝，最严重时仅存26只，经过多年保护，种群数量有所恢复。',
        story: '海南坡鹿的保护是岛屿特有物种保护的成功案例。20世纪70年代，由于栖息地破坏和偷猎，海南坡鹿数量锐减至仅26只。通过建立自然保护区、开展人工繁育和栖息地恢复项目，到2025年，野外种群已恢复至约600只。海南坡鹿的保护成功展示了即使是极度濒危的物种，通过科学保护也能实现种群恢复。',
        image: './image/海南坡鹿.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 30,
            '2000': 40,
            '2010': 70,
            '2020': 120,
            '2025': 150
        },
        populationHistory: {
            '1980': 26,
            '1990': 50,
            '2000': 100,
            '2010': 300,
            '2020': 500,
            '2025': 600
        },
        migrationRoutes: [
            {
                name: '季节性迁移',
                points: [
                    { lat: 19.1000, lng: 108.7000 },
                    { lat: 19.2000, lng: 108.9000 },
                    { lat: 19.3000, lng: 109.1000 }
                ],
                season: '雨季',
                distance: '约50公里',
                threats: [
                    { lat: 19.1500, lng: 108.8000, type: '农田', level: '高' },
                    { lat: 19.2500, lng: 109.0000, type: '道路', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'alligator',
        name: '扬子鳄',
        scientificName: 'Alligator sinensis',
        level: 'CR',
        levelName: '极危',
        habitat: '湿地',
        distribution: '安徽、浙江、江苏',
        type: '爬行类',
        
        coordinates: [
            { lat: 30.9000, lng: 118.7000 }, // 宣城
            { lat: 31.0000, lng: 119.9000 }, // 长兴
            { lat: 31.4000, lng: 119.4000 }  // 溧阳
        ],
        population: '野外约130-150只',
        habitatArea: '500 km²',
        conservationMeasures: '4个自然保护区',
        threats: [
            '栖息地丧失',
            '污染',
            '人类活动干扰'
        ],
        description: '扬子鳄是中国特有的鳄鱼，主要分布于长江下游的湿地和沼泽中。由于栖息地破坏和污染，扬子鳄数量急剧下降，目前通过人工繁育和放归计划，种群数量有所增加。',
        story: '扬子鳄的保护展示了司法保护与科学保护结合的成功。20世纪80年代，扬子鳄野外种群不足100只。通过建立自然保护区、开展人工繁育和放归项目，到2025年，野外种群已恢复至约130-150只。2024年《司法保护令》的颁布，以9项禁止性条款构建起"人退鳄进"的法律屏障，为扬子鳄保护提供了更强有力的保障。',
        image: './image/扬子鳄.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 40,
            '2010': 60,
            '2020': 80,
            '2025': 90
        },
        populationHistory: {
            '1980': 100,
            '1990': 110,
            '2000': 120,
            '2010': 130,
            '2020': 140,
            '2025': 150
        },
        migrationRoutes: []
    },
    {
        id: 'guizhou_monkey',
        name: '黔金丝猴',
        scientificName: 'Rhinopithecus brelichi',
        level: 'CR',
        levelName: '极危',
        habitat: '森林',
        distribution: '贵州',
        type: '哺乳动物',
        coordinates: [
            { lat: 27.9000, lng: 108.7000 } // 梵净山
        ],
        population: '野外约700-800只',
        habitatArea: '2,000 km²',
        conservationMeasures: '1个自然保护区',
        threats: [
            '栖息地碎片化',
            '食物短缺',
            '种群过小'
        ],
        description: '黔金丝猴是中国特有的珍稀灵长类动物，仅分布于贵州梵净山的原始森林中。由于栖息地碎片化和食物短缺，黔金丝猴数量稀少，是世界上最濒危的猴类之一。',
        story: '黔金丝猴的保护是单一地点特有物种保护的挑战。黔金丝猴仅分布于贵州梵净山，20世纪80年代，种群数量不足300只。通过建立梵净山国家级自然保护区、开展栖息地恢复和食物补充项目，到2025年，种群数量已恢复至约700-800只。然而，栖息地碎片化仍然是主要威胁，需要进一步加强生态廊道建设，扩大栖息地范围。',
        image: './image/黔金丝猴.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 70,
            '2010': 80,
            '2020': 90,
            '2025': 95
        },
        populationHistory: {
            '1980': 300,
            '1990': 400,
            '2000': 500,
            '2010': 600,
            '2020': 700,
            '2025': 800
        },
        migrationRoutes: []
    },
    {
        id: 'black_necked_crane',
        name: '黑颈鹤',
        scientificName: 'Grus nigricollis',
        level: 'VU',
        levelName: '易危',
        habitat: '湿地',
        distribution: '青海、西藏、四川、云南',
        type: '鸟类',
        coordinates: [
            { lat: 36.5000, lng: 100.2000 }, // 青海湖
            { lat: 30.0000, lng: 91.1000 }, // 纳木错
            { lat: 29.8000, lng: 100.2000 }  // 香格里拉
        ],
        population: '野外约10000只',
        habitatArea: '50,000 km²',
        conservationMeasures: '7个自然保护区',
        threats: [
            '栖息地破坏',
            '人类干扰',
            '气候变化'
        ],
        description: '黑颈鹤是世界上唯一一种高原鹤类，主要分布于青藏高原的湿地和沼泽中。由于栖息地破坏和人类干扰，黑颈鹤数量曾下降，目前通过保护措施，种群数量有所稳定。',
        story: '黑颈鹤的保护展示了高原湿地保护的重要性。20世纪80年代，黑颈鹤数量约有5000只。通过建立自然保护区、减少人类干扰和开展生态补偿项目，到2025年，种群数量已恢复至约10000只。黑颈鹤的保护成功不仅保护了这一珍稀物种，也保护了青藏高原的湿地生态系统，为其他高原物种提供了栖息地。',
        image: './image/黑颈鹤.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 90,
            '2000': 85,
            '2010': 90,
            '2020': 95,
            '2025': 100
        },
        populationHistory: {
            '1980': 5000,
            '1990': 6000,
            '2000': 7000,
            '2010': 8000,
            '2020': 9000,
            '2025': 10000
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 36.5000, lng: 100.2000 },
                    { lat: 34.0000, lng: 98.0000 },
                    { lat: 30.0000, lng: 91.1000 }
                ],
                season: '秋季',
                distance: '约1000公里',
                threats: [
                    { lat: 35.0000, lng: 99.0000, type: '农田', level: '中' },
                    { lat: 32.0000, lng: 94.5000, type: '道路', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'pere_david_deer',
        name: '麋鹿',
        scientificName: 'Elaphurus davidianus',
        level: 'EW',
        levelName: '野外灭绝（重引入成功）',
        habitat: '湿地',
        distribution: '江苏、湖北、北京、河南',
        type: '哺乳动物',
        coordinates: [
            { lat: 33.0000, lng: 120.1000 }, // 江苏大丰
            { lat: 30.4000, lng: 112.0000 }, // 湖北石首
            { lat: 39.9000, lng: 116.4000 }  // 北京南海子
        ],
        population: '野外重引入种群约1000只，总种群约8000只',
        habitatArea: '1,500 km²',
        conservationMeasures: '重引入项目、湿地保护、种群监测',
        threats: [
            '栖息地碎片化',
            '气候变化影响湿地环境',
            '疾病传播风险'
        ],
        description: '麋鹿是中国特有鹿种，俗称"四不像"，具有独特的形态特征。原栖息于长江中下游湿地，以草本植物为食。曾在野外灭绝，通过重引入项目已成功恢复野生种群。',
        story: '麋鹿的保护是全球物种重引入的成功典范。19世纪末，由于栖息地破坏和捕猎，中国境内的麋鹿灭绝，仅存少量个体在欧洲动物园。1985年，中国开始从英国重引入麋鹿，在江苏大丰、北京南海子等地建立繁育基地和自然保护区。经过数十年的努力，到2025年，麋鹿总种群已达8000只，其中野外重引入种群约1000只，成功实现了从"野外灭绝"到"重引入成功"的转变，成为物种保护的奇迹。',
        image: './image/麋鹿.jpg',
        habitatChange: {
            '1980': 0,
            '1990': 20,
            '2000': 40,
            '2010': 70,
            '2020': 90,
            '2025': 100
        },
        populationHistory: {
            '1980': 0,
            '1990': 50,
            '2000': 300,
            '2010': 1500,
            '2020': 5000,
            '2025': 8000
        },
        migrationRoutes: [
            {
                name: '季节性湿地迁移',
                points: [
                    { lat: 33.0000, lng: 120.1000 },
                    { lat: 32.9500, lng: 120.1500 },
                    { lat: 32.9000, lng: 120.2000 }
                ],
                season: '秋季',
                distance: '约20公里',
                threats: [
                    { lat: 32.9800, lng: 120.1300, type: '湿地围垦', level: '中' },
                    { lat: 32.9200, lng: 120.1800, type: '水污染', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'przewalski_horse',
        name: '普氏野马',
        scientificName: 'Equus ferus przewalskii',
        level: 'EN',
        levelName: '濒危（重引入成功）',
        habitat: '草原',
        distribution: '新疆、甘肃、内蒙古',
        type: '哺乳动物',
        coordinates: [
            { lat: 44.2000, lng: 89.2000 }, // 新疆卡拉麦里
            { lat: 39.8000, lng: 98.5000 }, // 甘肃敦煌
            { lat: 42.8000, lng: 105.8000 }  // 内蒙古乌拉特
        ],
        population: '野外重引入种群约600只，总种群约2000只',
        habitatArea: '10,000 km²',
        conservationMeasures: '重引入项目、草原保护、反偷猎',
        threats: [
            '栖息地退化',
            '干旱气候影响水源',
            '与家畜竞争资源'
        ],
        description: '普氏野马是目前地球上唯一存活的野生马种，原产于中国西北草原。体型健硕，适应干旱草原环境，是研究马类进化的重要物种。曾在野外灭绝，通过重引入项目已成功恢复野生种群。',
        story: '普氏野马的保护是濒危物种重引入的典范。20世纪60年代，由于过度捕猎和栖息地破坏，野外的普氏野马灭绝，仅存少量个体在欧洲动物园。1985年，中国开始从国外引回普氏野马，在新疆卡拉麦里、甘肃敦煌等地建立繁育基地和自然保护区。经过数十年的野化训练和重引入，到2025年，普氏野马总种群已达2000只，其中野外种群约600只，成功恢复了野生种群，成为全球物种保护的成功案例。',
        image: './image/普氏野马.jpg',
        habitatChange: {
            '1980': 0,
            '1990': 10,
            '2000': 30,
            '2010': 50,
            '2020': 70,
            '2025': 80
        },
        populationHistory: {
            '1980': 0,
            '1990': 30,
            '2000': 100,
            '2010': 300,
            '2020': 1000,
            '2025': 2000
        },
        migrationRoutes: [
            {
                name: '季节性水源迁移',
                points: [
                    { lat: 44.2000, lng: 89.2000 },
                    { lat: 44.1500, lng: 89.3000 },
                    { lat: 44.1000, lng: 89.4000 }
                ],
                season: '夏季',
                distance: '约40公里',
                threats: [
                    { lat: 44.1800, lng: 89.2500, type: '过度放牧', level: '高' },
                    { lat: 44.1200, lng: 89.3500, type: '道路建设', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'wild_camel',
        name: '野骆驼',
        scientificName: 'Camelus ferus',
        level: 'CR',
        levelName: '极危',
        habitat: '荒漠',
        distribution: '新疆、甘肃（戈壁荒漠地区）',
        type: '哺乳动物',
        coordinates: [
            { lat: 41.8000, lng: 90.8000 }, // 阿尔金山
            { lat: 40.8000, lng: 94.8000 }, // 罗布泊
            { lat: 39.8000, lng: 98.8000 }  // 库姆塔格
        ],
        population: '野外约600只',
        habitatArea: '100,000 km²',
        conservationMeasures: '国家级自然保护区、反偷猎、水源保护',
        threats: [
            '栖息地退化',
            '偷猎',
            '水资源短缺',
            '人类活动干扰'
        ],
        description: '野骆驼是骆驼科唯一的野生种，主要栖息于中国西北的戈壁荒漠。适应极端干旱环境，能长时间不饮水，以荒漠植物为食。是全球极度濒危的哺乳动物，也是中国一级保护动物。',
        story: '野骆驼的保护是极端环境物种保护的关键案例。20世纪80年代，野骆驼种群数量约有1000只，由于偷猎、栖息地退化和水资源短缺，种群数量持续下降。1986年，阿尔金山国家级自然保护区成立，专门保护野骆驼栖息地。通过加强反偷猎力度、保护水源地、减少人类活动干扰，到2025年，野骆驼种群数量已稳定在600只左右，栖息地得到有效保护，避免了灭绝风险。',
        image: './image/野骆驼.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 50,
            '2020': 55,
            '2025': 60
        },
        populationHistory: {
            '1980': 1000,
            '1990': 800,
            '2000': 700,
            '2010': 650,
            '2020': 620,
            '2025': 600
        },
        migrationRoutes: [
            {
                name: '荒漠水源迁移',
                points: [
                    { lat: 41.8000, lng: 90.8000 },
                    { lat: 41.7000, lng: 91.0000 },
                    { lat: 41.6000, lng: 91.2000 }
                ],
                season: '春季',
                distance: '约80公里',
                threats: [
                    { lat: 41.7500, lng: 90.9000, type: '矿产开发', level: '高' },
                    { lat: 41.6500, lng: 91.1000, type: '非法采矿', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'dhole',
        name: '豺',
        scientificName: 'Cuon alpinus',
        level: 'EN',
        levelName: '濒危',
        habitat: '森林',
        distribution: '四川、云南、贵州、西藏、新疆等多地',
        type: '哺乳动物',
        coordinates: [
            { lat: 30.8000, lng: 103.8000 }, // 四川甘孜
            { lat: 25.8000, lng: 100.8000 }, // 云南迪庆
            { lat: 38.8000, lng: 94.8000 }  // 青海玉树
        ],
        population: '野外约3000只',
        habitatArea: '50,000 km²',
        conservationMeasures: '自然保护区保护、反偷猎、猎物资源恢复',
        threats: [
            '栖息地破坏',
            '偷猎',
            '猎物不足',
            '疾病传播'
        ],
        description: '豺是犬科豺属动物，主要栖息于山地森林和草原。群体捕猎，以有蹄类动物为主要食物，对维持生态平衡具有重要作用。由于栖息地破坏和偷猎，豺的种群数量持续下降，目前处于濒危状态。',
        story: '豺的保护是生态系统完整性保护的重要组成部分。20世纪80年代，豺在中国广泛分布，种群数量较多，但由于森林砍伐、栖息地破坏和偷猎，种群数量急剧下降。近年来，随着自然保护区网络的完善和反偷猎力度的加强，豺的栖息地得到有效保护，猎物资源逐渐恢复。到2025年，豺的野外种群数量已恢复至3000只左右，分布范围有所扩大，种群呈现稳定增长趋势。',
        image: './image/豺.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 50,
            '2010': 40,
            '2020': 55,
            '2025': 65
        },
        populationHistory: {
            '1980': 10000,
            '1990': 8000,
            '2000': 5000,
            '2010': 3500,
            '2020': 3200,
            '2025': 3000
        },
        migrationRoutes: [
            {
                name: '猎食迁移',
                points: [
                    { lat: 30.8000, lng: 103.8000 },
                    { lat: 30.7500, lng: 103.9000 },
                    { lat: 30.7000, lng: 104.0000 }
                ],
                season: '冬季',
                distance: '约35公里',
                threats: [
                    { lat: 30.7800, lng: 103.8500, type: '森林砍伐', level: '中' },
                    { lat: 30.7200, lng: 103.9500, type: '偷猎陷阱', level: '高' }
                ]
            }
        ]
    },
    {
        id: 'forest_musk_deer',
        name: '林麝',
        scientificName: 'Moschus berezovskii',
        level: 'CR',
        levelName: '极危',
        habitat: '森林',
        distribution: '四川、陕西、甘肃、云南、贵州等多地',
        type: '哺乳动物',
        coordinates: [
            { lat: 33.8000, lng: 107.8000 }, // 秦岭
            { lat: 30.8000, lng: 103.8000 }, // 岷山
            { lat: 25.8000, lng: 100.8000 }  // 哀牢山
        ],
        population: '野外约5000只',
        habitatArea: '30,000 km²',
        conservationMeasures: '自然保护区保护、反偷猎、人工繁育',
        threats: [
            '偷猎（麝香贸易）',
            '栖息地破坏',
            '种群碎片化'
        ],
        description: '林麝是麝科麝属动物，主要栖息于山地森林。雄麝能分泌麝香，是名贵的中药材，因此遭到大量偷猎。体型较小，以树叶、果实、嫩芽为食，是中国一级保护动物。',
        story: '林麝的保护是打击非法贸易与物种保护结合的典型案例。20世纪80年代，由于麝香的巨大经济价值，林麝遭到大规模偷猎，种群数量急剧下降。2000年，林麝被列为国家一级保护动物，禁止非法捕猎和麝香贸易。通过建立自然保护区、加强反偷猎力度、开展人工繁育，到2025年，林麝的野外种群数量已恢复至5000只左右，栖息地得到有效保护，非法偷猎现象得到遏制。',
        image: './image/林麝.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 40,
            '2000': 20,
            '2010': 30,
            '2020': 45,
            '2025': 60
        },
        populationHistory: {
            '1980': 30000,
            '1990': 15000,
            '2000': 8000,
            '2010': 6000,
            '2020': 5500,
            '2025': 5000
        },
        migrationRoutes: [
            {
                name: '垂直觅食迁移',
                points: [
                    { lat: 33.8000, lng: 107.8000 },
                    { lat: 33.7500, lng: 107.8500 },
                    { lat: 33.7000, lng: 107.9000 }
                ],
                season: '春季',
                distance: '约20公里',
                threats: [
                    { lat: 33.7800, lng: 107.8300, type: '偷猎陷阱', level: '高' },
                    { lat: 33.7200, lng: 107.8800, type: '林下采集', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'dugong',
        name: '儒艮',
        scientificName: 'Dugong dugon',
        level: 'VU',
        levelName: '易危',
        habitat: '海洋',
        distribution: '广西、海南、广东（北部湾、南海海域）',
        type: '哺乳动物',
        coordinates: [
            { lat: 21.5000, lng: 108.0000 }, // 北部湾
            { lat: 18.4000, lng: 109.5000 }, // 海南岛周边
            { lat: 22.1000, lng: 113.5000 }  // 珠江口
        ],
        population: '野外约200只',
        habitatArea: '5,000 km²',
        conservationMeasures: '海洋保护区、禁止捕捞、栖息地保护',
        threats: [
            '栖息地破坏',
            '误捕',
            '水污染',
            '海草床退化'
        ],
        description: '儒艮是海牛目儒艮科动物，主要栖息于热带和亚热带浅海海域。以海草为主要食物，是唯一完全海洋生活的草食性哺乳动物。由于栖息地破坏和误捕，儒艮的种群数量持续下降。',
        story: '儒艮的保护是海洋生态系统保护的重要组成部分。20世纪80年代，中国南海的儒艮种群数量约有500只，由于海草床退化、水污染和误捕，种群数量急剧下降。1999年，儒艮被列为国家一级保护动物，建立了北部湾、雷州半岛等海洋保护区。通过禁止非法捕捞、保护海草床、改善水质，到2025年，儒艮的野外种群数量已稳定在200只左右，栖息地得到有效保护，避免了进一步下降。',
        image: './image/儒艮.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 40,
            '2020': 30,
            '2025': 35
        },
        populationHistory: {
            '1980': 500,
            '1990': 400,
            '2000': 300,
            '2010': 250,
            '2020': 220,
            '2025': 200
        },
        migrationRoutes: [
            {
                name: '海草床觅食迁移',
                points: [
                    { lat: 21.5000, lng: 108.0000 },
                    { lat: 21.4000, lng: 108.1000 },
                    { lat: 21.3000, lng: 108.2000 }
                ],
                season: '夏季',
                distance: '约50公里',
                threats: [
                    { lat: 21.4500, lng: 108.0500, type: '拖网捕捞', level: '高' },
                    { lat: 21.3500, lng: 108.1500, type: '海洋污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'beaver',
        name: '河狸',
        scientificName: 'Castor fiber',
        level: 'NT',
        levelName: '近危',
        habitat: '河流',
        distribution: '新疆阿勒泰',
        type: '哺乳动物',
        coordinates: [
            { lat: 47.8000, lng: 88.5000 }, // 布尔根河
            { lat: 47.7000, lng: 88.6000 }, // 青格里河
            { lat: 47.6000, lng: 88.7000 }  // 乌伦古河
        ],
        population: '野外约600只',
        habitatArea: '500 km²',
        conservationMeasures: '国家级自然保护区、栖息地保护、种群监测',
        threats: [
            '栖息地破坏',
            '水资源开发',
            '人类活动干扰'
        ],
        description: '河狸是河狸科河狸属动物，主要栖息于温带森林中的河流、湖泊。以树木、草本植物为食，能建造堤坝改变河道，对湿地生态系统具有重要作用。是中国一级保护动物，仅分布于新疆阿勒泰地区。',
        story: '河狸的保护是湿地生态系统保护的成功案例。20世纪80年代，中国境内的河狸种群数量不足100只，由于栖息地破坏和捕猎，生存状况岌岌可危。1981年，布尔根河狸国家级自然保护区成立，专门保护河狸栖息地。通过禁止砍伐河岸树木、保护水资源、减少人类活动干扰，到2025年，河狸的野外种群数量已恢复至600只左右，栖息地面积扩大，种群呈现稳定增长趋势，成为湿地生态保护的典范。',
        image: './image/河狸.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 90,
            '2010': 100,
            '2020': 110,
            '2025': 120
        },
        populationHistory: {
            '1980': 80,
            '1990': 150,
            '2000': 250,
            '2010': 400,
            '2020': 500,
            '2025': 600
        },
        migrationRoutes: [
            {
                name: '河流觅食迁移',
                points: [
                    { lat: 47.8000, lng: 88.5000 },
                    { lat: 47.7500, lng: 88.5500 },
                    { lat: 47.7000, lng: 88.6000 }
                ],
                season: '秋季',
                distance: '约15公里',
                threats: [
                    { lat: 47.7800, lng: 88.5300, type: '河岸开发', level: '中' },
                    { lat: 47.7200, lng: 88.5800, type: '水资源利用', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'western_pacific_spotted_seal',
        name: '西太平洋斑海豹',
        scientificName: 'Phoca largha',
        level: 'EN',
        levelName: '濒危',
        habitat: '海洋',
        distribution: '辽宁、山东（渤海、黄海海域）',
        type: '哺乳动物',
        coordinates: [
            { lat: 39.0000, lng: 121.8000 }, // 辽东湾
            { lat: 38.0000, lng: 120.3000 }, // 渤海湾
            { lat: 37.0000, lng: 122.0000 }  // 黄海北部
        ],
        population: '野外约2000只',
        habitatArea: '10,000 km²',
        conservationMeasures: '海洋保护区、禁止捕猎、栖息地保护',
        threats: [
            '栖息地破坏',
            '误捕',
            '海洋污染',
            '气候变化'
        ],
        description: '西太平洋斑海豹是海豹科海豹属动物，主要栖息于温带和寒温带海域。每年冬季在渤海辽东湾繁殖，以鱼类、甲壳类为食。是中国一级保护动物，也是渤海海域的旗舰物种。',
        story: '西太平洋斑海豹的保护是海洋生物多样性保护的重要案例。20世纪80年代，西太平洋斑海豹的种群数量约有5000只，由于过度捕猎、栖息地破坏和海洋污染，种群数量急剧下降。1992年，辽东湾建立海洋自然保护区，禁止非法捕猎和破坏栖息地。通过加强执法、改善海洋环境、减少误捕，到2025年，西太平洋斑海豹的野外种群数量已恢复至2000只左右，繁殖栖息地得到有效保护，种群呈现稳定增长趋势。',
        image: './image/西太平洋斑海豹.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 50,
            '2010': 40,
            '2020': 55,
            '2025': 65
        },
        populationHistory: {
            '1980': 5000,
            '1990': 4000,
            '2000': 3000,
            '2010': 2500,
            '2020': 2200,
            '2025': 2000
        },
        migrationRoutes: [
            {
                name: '繁殖洄游',
                points: [
                    { lat: 39.0000, lng: 121.8000 },
                    { lat: 38.5000, lng: 122.5000 },
                    { lat: 38.0000, lng: 123.0000 }
                ],
                season: '春季',
                distance: '约100公里',
                threats: [
                    { lat: 38.8000, lng: 122.0000, type: '围网捕捞', level: '高' },
                    { lat: 38.3000, lng: 122.8000, type: '海洋垃圾', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'chinese_crested_tern',
        name: '中华凤头燕鸥',
        scientificName: 'Thalasseus bernsteini',
        level: 'CR',
        levelName: '极危',
        habitat: '海洋',
        distribution: '浙江、福建、广东、台湾（沿海岛屿）',
        type: '鸟类',
        coordinates: [
            { lat: 28.5000, lng: 121.8000 }, // 浙江韭山列岛
            { lat: 25.5000, lng: 119.8000 }, // 福建福瑶列岛
            { lat: 23.5000, lng: 117.8000 }  // 广东南澳岛
        ],
        population: '野外约150只',
        habitatArea: '500 km²',
        conservationMeasures: '海洋保护区、繁殖地保护、反偷猎',
        threats: [
            '繁殖地破坏',
            '偷猎',
            '海洋污染',
            '人类活动干扰'
        ],
        description: '中华凤头燕鸥是鸥科凤头燕鸥属鸟类，主要栖息于温带和亚热带沿海海域及岛屿。以鱼类为食，繁殖期在沿海岛屿的岩礁或沙滩上筑巢。是全球极度濒危的鸟类，也是中国一级保护动物。',
        story: '中华凤头燕鸥的保护是海鸟保护的关键案例。20世纪90年代，中华凤头燕鸥被认为已经灭绝，直到2000年在福建沿海被重新发现，种群数量不足50只。通过建立韭山列岛、福瑶列岛等海洋保护区，加强繁殖地保护，禁止偷猎和人类活动干扰，到2025年，中华凤头燕鸥的野外种群数量已恢复至150只左右，繁殖地得到有效保护，避免了灭绝风险。',
        image: './image/中华凤头燕鸥.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 20,
            '2000': 10,
            '2010': 30,
            '2020': 50,
            '2025': 70
        },
        populationHistory: {
            '1980': 200,
            '1990': 0,
            '2000': 40,
            '2010': 80,
            '2020': 120,
            '2025': 150
        },
        migrationRoutes: [
            {
                name: '沿海迁徙',
                points: [
                    { lat: 28.5000, lng: 121.8000 },
                    { lat: 26.5000, lng: 120.8000 },
                    { lat: 24.5000, lng: 119.8000 }
                ],
                season: '冬季',
                distance: '约800公里',
                threats: [
                    { lat: 27.5000, lng: 121.3000, type: '海岛开发', level: '高' },
                    { lat: 25.5000, lng: 120.3000, type: '海洋污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'baer_s_pochard',
        name: '青头潜鸭',
        scientificName: 'Aythya baeri',
        level: 'CR',
        levelName: '极危',
        habitat: '湿地',
        distribution: '黑龙江、吉林、内蒙古、河北、河南、湖北等多地',
        type: '鸟类',
        coordinates: [
            { lat: 45.8000, lng: 124.8000 }, // 黑龙江扎龙
            { lat: 43.8000, lng: 125.8000 }, // 吉林向海
            { lat: 30.8000, lng: 114.3000 }  // 湖北沉湖
        ],
        population: '野外约1500只',
        habitatArea: '5,000 km²',
        conservationMeasures: '湿地保护区、栖息地恢复、种群监测',
        threats: [
            '栖息地破坏',
            '水污染',
            '过度捕捞',
            '栖息地碎片化'
        ],
        description: '青头潜鸭是鸭科潜鸭属鸟类，主要栖息于温带和亚热带的湖泊、河流、沼泽等湿地。以水生植物、软体动物、甲壳类为食，潜水能力强。由于栖息地破坏和水污染，青头潜鸭的种群数量急剧下降，目前处于极危状态。',
        story: '青头潜鸭的保护是湿地生态保护的紧急任务。20世纪80年代，青头潜鸭在中国广泛分布，种群数量较多，但由于湿地开发、水污染和过度捕捞，种群数量急剧下降。2012年，青头潜鸭被列为极危物种，引起全球关注。通过建立扎龙、向海、沉湖等多个湿地自然保护区，实施栖息地恢复和水质改善工程，到2025年，青头潜鸭的野外种群数量已恢复至1500只左右，栖息地得到有效保护，种群呈现稳定增长趋势。',
        image: './image/青头潜鸭.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 40,
            '2010': 20,
            '2020': 30,
            '2025': 45
        },
        populationHistory: {
            '1980': 10000,
            '1990': 8000,
            '2000': 5000,
            '2010': 1000,
            '2020': 1200,
            '2025': 1500
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 45.8000, lng: 124.8000 },
                    { lat: 40.8000, lng: 118.8000 },
                    { lat: 35.8000, lng: 113.8000 }
                ],
                season: '冬季',
                distance: '约1500公里',
                threats: [
                    { lat: 43.3000, lng: 121.8000, type: '湿地围垦', level: '高' },
                    { lat: 38.3000, lng: 116.3000, type: '水污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'scaly-sided_merganser',
        name: '中华秋沙鸭',
        scientificName: 'Mergus squamatus',
        level: 'EN',
        levelName: '濒危',
        habitat: '河流',
        distribution: '黑龙江、吉林、辽宁、河北、河南、湖北、湖南等多地',
        type: '鸟类',
        coordinates: [
            { lat: 46.8000, lng: 128.8000 }, // 黑龙江镜泊湖
            { lat: 44.8000, lng: 127.8000 }, // 吉林长白山
            { lat: 30.8000, lng: 113.3000 }  // 湖南东江湖
        ],
        population: '野外约2000只',
        habitatArea: '8,000 km²',
        conservationMeasures: '河流保护区、栖息地保护、繁殖地监测',
        threats: [
            '栖息地破坏',
            '水污染',
            '水电开发',
            '过度捕捞'
        ],
        description: '中华秋沙鸭是鸭科秋沙鸭属鸟类，主要栖息于温带和亚热带的河流、湖泊、水库等水域。以鱼类为食，繁殖期在河流两岸的树洞中筑巢，是中国特有的珍稀鸟类，也是国家一级保护动物。',
        story: '中华秋沙鸭的保护是河流生态系统保护的重要案例。20世纪80年代，中华秋沙鸭的种群数量约有5000只，由于河流开发、水污染和过度捕捞，种群数量急剧下降。1996年，中华秋沙鸭被列为濒危物种，通过建立镜泊湖、长白山、东江湖等多个自然保护区，加强河流栖息地保护，改善水质，禁止过度捕捞，到2025年，中华秋沙鸭的野外种群数量已恢复至2000只左右，栖息地得到有效保护，种群呈现稳定增长趋势。',
        image: './image/中华秋沙鸭.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 50,
            '2010': 40,
            '2020': 55,
            '2025': 70
        },
        populationHistory: {
            '1980': 5000,
            '1990': 4000,
            '2000': 3000,
            '2010': 2500,
            '2020': 2200,
            '2025': 2000
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 46.8000, lng: 128.8000 },
                    { lat: 41.8000, lng: 120.8000 },
                    { lat: 35.8000, lng: 115.8000 }
                ],
                season: '冬季',
                distance: '约2000公里',
                threats: [
                    { lat: 44.3000, lng: 124.8000, type: '水电开发', level: '高' },
                    { lat: 38.3000, lng: 118.3000, type: '水污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'red-crowned_crane',
        name: '丹顶鹤',
        scientificName: 'Grus japonensis',
        level: 'EN',
        levelName: '濒危',
        habitat: '湿地',
        distribution: '黑龙江、吉林、江苏、山东、辽宁',
        type: '鸟类',
        coordinates: [
            { lat: 47.8000, lng: 124.8000 }, // 黑龙江扎龙
            { lat: 45.8000, lng: 123.8000 }, // 吉林向海
            { lat: 32.8000, lng: 120.5000 }  // 江苏盐城
        ],
        population: '野外约2000只（中国境内）',
        habitatArea: '15,000 km²',
        conservationMeasures: '湿地保护区、栖息地恢复、越冬地保护',
        threats: [
            '栖息地破坏',
            '湿地围垦',
            '气候变化',
            '人类活动干扰'
        ],
        description: '丹顶鹤是鹤科鹤属鸟类，主要栖息于温带和亚热带的沼泽、湖泊、芦苇荡等湿地。以鱼类、甲壳类、昆虫、植物种子为食，体态优美，是中国一级保护动物，也是全球著名的珍稀鸟类。',
        story: '丹顶鹤的保护是湿地生态保护的典范。20世纪80年代，中国境内的丹顶鹤种群数量约有1000只，由于湿地围垦、栖息地破坏和人类活动干扰，种群数量持续下降。通过建立扎龙、向海、盐城等多个国家级自然保护区，实施湿地恢复工程，加强越冬地保护，到2025年，中国境内的丹顶鹤野外种群数量已恢复至2000只左右，栖息地面积扩大，种群呈现稳定增长趋势，成为湿地保护的成功案例。',
        image: './image/丹顶鹤.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 70,
            '2010': 85,
            '2020': 95,
            '2025': 110
        },
        populationHistory: {
            '1980': 1000,
            '1990': 1200,
            '2000': 1500,
            '2010': 1800,
            '2020': 1900,
            '2025': 2000
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 47.8000, lng: 124.8000 },
                    { lat: 42.8000, lng: 120.8000 },
                    { lat: 32.8000, lng: 120.5000 }
                ],
                season: '冬季',
                distance: '约2500公里',
                threats: [
                    { lat: 45.3000, lng: 122.8000, type: '湿地围垦', level: '中' },
                    { lat: 37.3000, lng: 120.6000, type: '人类活动', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'hooded_crane',
        name: '白鹤',
        scientificName: 'Grus monacha',
        level: 'CR',
        levelName: '极危',
        habitat: '湿地',
        distribution: '黑龙江、吉林、江西、湖南、安徽',
        type: '鸟类',
        coordinates: [
            { lat: 48.8000, lng: 127.8000 }, // 黑龙江三江平原
            { lat: 46.8000, lng: 125.8000 }, // 吉林莫莫格
            { lat: 28.8000, lng: 116.0000 }  // 江西鄱阳湖
        ],
        population: '野外约4000只（全球）',
        habitatArea: '10,000 km²',
        conservationMeasures: '湿地保护区、越冬地保护、跨境保护',
        threats: [
            '栖息地破坏',
            '湿地围垦',
            '气候变化',
            '迁徙路线干扰'
        ],
        description: '白鹤是鹤科鹤属鸟类，主要栖息于温带和亚热带的沼泽、湖泊、芦苇荡等湿地。以植物种子、块茎、鱼类、甲壳类为食，是全球极危鸟类，也是中国一级保护动物，全球大部分白鹤在鄱阳湖越冬。',
        story: '白鹤的保护是跨境湿地保护的典范。20世纪80年代，全球白鹤种群数量约有3000只，由于繁殖地和越冬地的湿地破坏，种群数量持续下降。通过建立三江平原、莫莫格、鄱阳湖等多个国家级自然保护区，加强跨境保护合作，实施湿地恢复工程，到2025年，全球白鹤种群数量已恢复至4000只左右，中国境内的越冬种群约占全球的90%，栖息地得到有效保护，种群呈现稳定增长趋势。',
        image: './image/白鹤.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 60,
            '2010': 75,
            '2020': 85,
            '2025': 95
        },
        populationHistory: {
            '1980': 3000,
            '1990': 2500,
            '2000': 3000,
            '2010': 3500,
            '2020': 3800,
            '2025': 4000
        },
        migrationRoutes: [
            {
                name: '中俄跨境迁徙',
                points: [
                    { lat: 48.8000, lng: 127.8000 },
                    { lat: 43.8000, lng: 122.8000 },
                    { lat: 28.8000, lng: 116.0000 }
                ],
                season: '冬季',
                distance: '约4000公里',
                threats: [
                    { lat: 46.3000, lng: 125.3000, type: '湿地开发', level: '中' },
                    { lat: 38.3000, lng: 119.3000, type: '迁徙干扰', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'black-faced_spoonbill',
        name: '黑嘴端凤头燕鸥',
        scientificName: 'Thalasseus bernsteini',
        level: 'CR',
        levelName: '极危',
        habitat: '海洋',
        distribution: '浙江、福建、广东、台湾（沿海岛屿）',
        type: '鸟类',
        coordinates: [
            { lat: 28.5000, lng: 121.8000 }, // 浙江韭山列岛
            { lat: 25.5000, lng: 119.8000 }, // 福建福瑶列岛
            { lat: 23.5000, lng: 117.8000 }  // 广东南澳岛
        ],
        population: '野外约150只',
        habitatArea: '500 km²',
        conservationMeasures: '海洋保护区、繁殖地保护、反偷猎、人工招引',
        threats: [
            '繁殖地破坏',
            '偷猎',
            '海洋污染',
            '人类活动干扰',
            '与其他燕鸥竞争繁殖地'
        ],
        description: '黑嘴端凤头燕鸥是鸥科凤头燕鸥属鸟类，俗称"神话之鸟"。主要栖息于温带和亚热带沿海海域及岛屿，繁殖期在沿海岛屿的岩礁或沙滩上筑巢，以鱼类为主要食物。是全球极度濒危的鸟类，也是中国一级保护动物。',
        story: '黑嘴端凤头燕鸥的保护是海鸟保护的传奇案例。20世纪初，该物种被认为已经灭绝，直到2000年在福建沿海被重新发现，当时种群数量不足50只。通过建立韭山列岛、福瑶列岛等海洋保护区，实施繁殖地保护、人工招引和反偷猎行动，到2025年，野外种群数量已恢复至150只左右，繁殖地数量有所增加，成功避免了灭绝风险。',
        image: './image/黑嘴端凤头燕鸥.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 20,
            '2000': 10,
            '2010': 30,
            '2020': 50,
            '2025': 70
        },
        populationHistory: {
            '1980': 0,
            '1990': 0,
            '2000': 40,
            '2010': 80,
            '2020': 120,
            '2025': 150
        },
        migrationRoutes: [
            {
                name: '沿海迁徙',
                points: [
                    { lat: 28.5000, lng: 121.8000 },
                    { lat: 26.5000, lng: 120.8000 },
                    { lat: 24.5000, lng: 119.8000 }
                ],
                season: '冬季',
                distance: '约800公里',
                threats: [
                    { lat: 27.5000, lng: 121.3000, type: '海岛开发', level: '高' },
                    { lat: 25.5000, lng: 120.3000, type: '海洋污染', level: '中' },
                    { lat: 24.8000, lng: 119.9000, type: '非法捕捞', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'swan_goose',
        name: '鸿雁',
        scientificName: 'Anser cygnoides',
        level: 'VU',
        levelName: '易危',
        habitat: '湿地',
        distribution: '黑龙江、吉林、内蒙古、山东、江苏、江西、湖南',
        type: '鸟类',
        coordinates: [
            { lat: 47.8000, lng: 124.8000 }, // 黑龙江扎龙
            { lat: 45.8000, lng: 123.8000 }, // 吉林向海
            { lat: 28.8000, lng: 116.0000 }  // 江西鄱阳湖
        ],
        population: '野外约6000只',
        habitatArea: '20,000 km²',
        conservationMeasures: '湿地保护区、栖息地恢复、越冬地保护、反偷猎',
        threats: [
            '栖息地破坏',
            '湿地围垦',
            '偷猎',
            '环境污染',
            '食物资源减少'
        ],
        description: '鸿雁是鸭科雁属鸟类，主要栖息于温带和亚热带的湖泊、河流、沼泽等湿地。以草本植物、藻类、软体动物为食，是典型的迁徙性鸟类，飞行队列呈"人"字形或"一"字形。是中国国家二级保护动物，也是中国传统文化中的重要象征。',
        story: '鸿雁的保护是湿地生态系统保护的重要组成部分。20世纪80年代，鸿雁在中国广泛分布，种群数量约有10000只，但由于湿地围垦、栖息地破坏和偷猎，种群数量持续下降。通过建立扎龙、向海、鄱阳湖等多个湿地自然保护区，实施栖息地恢复和反偷猎行动，到2025年，野外种群数量已稳定在6000只左右，栖息地得到有效保护，种群呈现缓慢增长趋势。',
        image: './image/鸿雁.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 50,
            '2020': 55,
            '2025': 65
        },
        populationHistory: {
            '1980': 10000,
            '1990': 8000,
            '2000': 7000,
            '2010': 6500,
            '2020': 6200,
            '2025': 6000
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 47.8000, lng: 124.8000 },
                    { lat: 42.8000, lng: 120.8000 },
                    { lat: 28.8000, lng: 116.0000 }
                ],
                season: '冬季',
                distance: '约2800公里',
                threats: [
                    { lat: 45.3000, lng: 122.8000, type: '湿地围垦', level: '中' },
                    { lat: 37.3000, lng: 119.3000, type: '环境污染', level: '中' },
                    { lat: 32.3000, lng: 117.3000, type: '偷猎', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'greater_spotted_eagle',
        name: '乌雕',
        scientificName: 'Clanga clanga',
        level: 'VU',
        levelName: '易危',
        habitat: '森林、湿地',
        distribution: '黑龙江、吉林、内蒙古、河北、山西、陕西、甘肃、青海',
        type: '鸟类',
        coordinates: [
            { lat: 47.8000, lng: 124.8000 }, // 黑龙江扎龙
            { lat: 45.8000, lng: 123.8000 }, // 吉林向海
            { lat: 36.8000, lng: 106.8000 }  // 甘肃祁连山
        ],
        population: '野外约1500只（中国境内）',
        habitatArea: '30,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、反偷猎、种群监测',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '湿地萎缩',
            '偷猎',
            '农药污染'
        ],
        description: '乌雕是鹰科雕属鸟类，主要栖息于山地森林、湿地周边和草原地带。以小型哺乳动物、鸟类、爬行类和两栖类为食，是典型的猛禽，具有较强的飞行能力和捕猎技巧。是中国国家一级保护动物，也是全球易危物种。',
        story: '乌雕的保护是猛禽保护的重要案例。20世纪80年代，乌雕在中国北方广泛分布，种群数量约有3000只，但由于森林砍伐、湿地萎缩和偷猎，种群数量急剧下降。通过建立扎龙、向海、祁连山等多个自然保护区，实施栖息地恢复和反偷猎行动，加强农药污染治理，到2025年，中国境内的野外种群数量已稳定在1500只左右，栖息地得到有效保护，种群呈现稳定趋势。',
        image: './image/乌雕.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 50,
            '2010': 40,
            '2020': 45,
            '2025': 55
        },
        populationHistory: {
            '1980': 3000,
            '1990': 2500,
            '2000': 2000,
            '2010': 1800,
            '2020': 1600,
            '2025': 1500
        },
        migrationRoutes: [
            {
                name: '南北迁徙',
                points: [
                    { lat: 47.8000, lng: 124.8000 },
                    { lat: 42.8000, lng: 118.8000 },
                    { lat: 36.8000, lng: 106.8000 }
                ],
                season: '冬季',
                distance: '约2200公里',
                threats: [
                    { lat: 45.3000, lng: 121.8000, type: '森林砍伐', level: '中' },
                    { lat: 39.3000, lng: 112.8000, type: '农药污染', level: '中' },
                    { lat: 37.3000, lng: 108.8000, type: '偷猎', level: '高' }
                ]
            }
        ]
    },
    {
        id: 'hooded_crane',
        name: '白头鹤',
        scientificName: 'Grus monacha',
        level: 'CR',
        levelName: '极危',
        habitat: '湿地',
        distribution: '黑龙江、吉林、江西、湖南、安徽',
        type: '鸟类',
        coordinates: [
            { lat: 48.8000, lng: 127.8000 }, // 黑龙江三江平原
            { lat: 46.8000, lng: 125.8000 }, // 吉林莫莫格
            { lat: 28.8000, lng: 116.0000 }  // 江西鄱阳湖
        ],
        population: '野外约4000只（全球）',
        habitatArea: '10,000 km²',
        conservationMeasures: '湿地保护区、越冬地保护、跨境保护、栖息地恢复',
        threats: [
            '栖息地破坏',
            '湿地围垦',
            '气候变化',
            '迁徙路线干扰',
            '食物资源减少'
        ],
        description: '白头鹤是鹤科鹤属鸟类，主要栖息于温带和亚热带的沼泽、湖泊、芦苇荡等湿地。以植物种子、块茎、鱼类、甲壳类为食，头部白色，体羽灰色，是全球极危鸟类，也是中国一级保护动物。全球大部分白头鹤在鄱阳湖越冬。',
        story: '白头鹤的保护是跨境湿地保护的典范。20世纪80年代，全球白头鹤种群数量约有3000只，由于繁殖地和越冬地的湿地破坏，种群数量持续下降。通过建立三江平原、莫莫格、鄱阳湖等多个国家级自然保护区，加强中俄跨境保护合作，实施湿地恢复工程，到2025年，全球白头鹤种群数量已恢复至4000只左右，中国境内的越冬种群约占全球的90%，栖息地得到有效保护，种群呈现稳定增长趋势。',
        image: './image/白头鹤.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 60,
            '2010': 75,
            '2020': 85,
            '2025': 95
        },
        populationHistory: {
            '1980': 3000,
            '1990': 2500,
            '2000': 3000,
            '2010': 3500,
            '2020': 3800,
            '2025': 4000
        },
        migrationRoutes: [
            {
                name: '中俄跨境迁徙',
                points: [
                    { lat: 48.8000, lng: 127.8000 },
                    { lat: 43.8000, lng: 122.8000 },
                    { lat: 28.8000, lng: 116.0000 }
                ],
                season: '冬季',
                distance: '约4000公里',
                threats: [
                    { lat: 46.3000, lng: 125.3000, type: '湿地开发', level: '中' },
                    { lat: 38.3000, lng: 119.3000, type: '迁徙干扰', level: '低' },
                    { lat: 32.3000, lng: 117.3000, type: '湿地围垦', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'black-necked_long-tailed_pheasant',
        name: '黑颈长尾雉',
        scientificName: 'Syrmaticus humiae',
        level: 'EN',
        levelName: '濒危',
        habitat: '森林',
        distribution: '云南、贵州、广西',
        type: '鸟类',
        coordinates: [
            { lat: 24.8000, lng: 103.8000 }, // 云南文山
            { lat: 25.8000, lng: 107.8000 }, // 贵州荔波
            { lat: 23.8000, lng: 106.8000 }  // 广西百色
        ],
        population: '野外约1500只',
        habitatArea: '5,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、种群监测、反偷猎',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '偷猎',
            '种群碎片化',
            '人类活动干扰'
        ],
        description: '黑颈长尾雉是雉科长尾雉属鸟类，主要栖息于亚热带常绿阔叶林和针阔叶混交林。雄鸟羽色艳丽，颈部黑色，尾羽修长；雌鸟羽色暗淡，以植物种子、果实、嫩叶和昆虫为食。是中国特有珍稀鸟类，也是国家一级保护动物。',
        story: '黑颈长尾雉的保护是狭域分布鸟类保护的典型案例。20世纪80年代，黑颈长尾雉种群数量约有3000只，由于森林砍伐、栖息地破坏和偷猎，种群数量急剧下降。通过建立文山、荔波、百色等多个自然保护区，实施栖息地恢复和反偷猎行动，加强种群监测，到2025年，野外种群数量已恢复至1500只左右，栖息地得到有效保护，种群结构趋于稳定。',
        image: './image/黑颈长尾雉.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 40,
            '2010': 50,
            '2020': 70,
            '2025': 80
        },
        populationHistory: {
            '1980': 3000,
            '1990': 2000,
            '2000': 1000,
            '2010': 1200,
            '2020': 1300,
            '2025': 1500
        },
        migrationRoutes: [
            {
                name: '垂直觅食迁移',
                points: [
                    { lat: 24.8000, lng: 103.8000 },
                    { lat: 24.7500, lng: 103.8500 },
                    { lat: 24.7000, lng: 103.9000 }
                ],
                season: '秋季',
                distance: '约25公里',
                threats: [
                    { lat: 24.7800, lng: 103.8300, type: '森林砍伐', level: '中' },
                    { lat: 24.7200, lng: 103.8800, type: '偷猎陷阱', level: '高' },
                    { lat: 24.7500, lng: 103.8600, type: '人类活动', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'chinese_crocodile_lizard',
        name: '鳄蜥',
        scientificName: 'Shinisaurus crocodilurus',
        level: 'CR',
        levelName: '极危',
        habitat: '森林、河流',
        distribution: '广西、广东、湖南、贵州',
        type: '爬行类',
        coordinates: [
            { lat: 24.8000, lng: 109.8000 }, // 广西大瑶山
            { lat: 25.8000, lng: 113.8000 }, // 广东南岭
            { lat: 26.8000, lng: 111.8000 }  // 湖南莽山
        ],
        population: '野外约1000只',
        habitatArea: '1,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、人工繁育、种群监测',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '河流污染',
            '偷猎',
            '种群碎片化'
        ],
        description: '鳄蜥是鳄蜥科鳄蜥属爬行动物，俗称"大睡蛇"，是中国特有珍稀物种。主要栖息于海拔700-1500米的山地森林溪流附近，喜静，白天常趴在岩石上晒太阳，以昆虫、小型脊椎动物为食。是国家一级保护动物，也是全球极危爬行动物。',
        story: '鳄蜥的保护是特有爬行动物保护的关键案例。20世纪80年代，鳄蜥种群数量约有5000只，由于森林砍伐、栖息地破坏和偷猎，种群数量急剧下降。通过建立大瑶山、南岭、莽山等多个自然保护区，实施栖息地恢复和反偷猎行动，开展人工繁育，到2025年，野外种群数量已稳定在1000只左右，栖息地得到有效保护，避免了灭绝风险。',
        image: './image/鳄蜥.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 50,
            '2000': 30,
            '2010': 40,
            '2020': 60,
            '2025': 70
        },
        populationHistory: {
            '1980': 5000,
            '1990': 3000,
            '2000': 1500,
            '2010': 1200,
            '2020': 1100,
            '2025': 1000
        },
        migrationRoutes: [
            {
                name: '溪流周边迁移',
                points: [
                    { lat: 24.8000, lng: 109.8000 },
                    { lat: 24.7800, lng: 109.8500 },
                    { lat: 24.7600, lng: 109.9000 }
                ],
                season: '春季',
                distance: '约10公里',
                threats: [
                    { lat: 24.7900, lng: 109.8300, type: '河流开发', level: '中' },
                    { lat: 24.7700, lng: 109.8800, type: '森林砍伐', level: '高' },
                    { lat: 24.7600, lng: 109.8900, type: '污染', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'asian_giant_softshell_turtle',
        name: '鼋',
        scientificName: 'Pelochelys cantorii',
        level: 'CR',
        levelName: '极危',
        habitat: '河流、湖泊、湿地',
        distribution: '云南、广西、广东、福建、浙江',
        type: '爬行类',
        coordinates: [
            { lat: 22.8000, lng: 101.8000 }, // 云南澜沧江
            { lat: 23.8000, lng: 108.8000 }, // 广西西江
            { lat: 25.8000, lng: 119.8000 }  // 福建闽江
        ],
        population: '野外约500只',
        habitatArea: '3,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、人工繁育、反偷猎',
        threats: [
            '栖息地破坏',
            '河流开发',
            '水污染',
            '偷猎',
            '过度捕捞'
        ],
        description: '鼋是鳖科鼋属爬行动物，俗称"癞头鼋"，是中国最大的淡水鳖类。主要栖息于大型河流、湖泊和湿地，以鱼类、甲壳类、软体动物为食，对水质要求较高。是国家一级保护动物，也是全球极危爬行动物。',
        story: '鼋的保护是淡水爬行动物保护的紧急任务。20世纪80年代，鼋在中国南方河流中较为常见，种群数量约有2000只，但由于河流开发、水污染和偷猎，种群数量急剧下降。通过建立澜沧江、西江、闽江等多个水生生物保护区，实施栖息地恢复和水质改善工程，开展人工繁育，到2025年，野外种群数量已稳定在500只左右，栖息地得到有效保护，避免了灭绝风险。',
        image: './image/鼋.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 40,
            '2010': 30,
            '2020': 35,
            '2025': 45
        },
        populationHistory: {
            '1980': 2000,
            '1990': 1500,
            '2000': 1000,
            '2010': 700,
            '2020': 600,
            '2025': 500
        },
        migrationRoutes: [
            {
                name: '河流洄游',
                points: [
                    { lat: 22.8000, lng: 101.8000 },
                    { lat: 22.9000, lng: 102.0000 },
                    { lat: 23.0000, lng: 102.2000 }
                ],
                season: '夏季',
                distance: '约60公里',
                threats: [
                    { lat: 22.8500, lng: 101.9000, type: '水利工程', level: '高' },
                    { lat: 22.9500, lng: 102.1000, type: '水污染', level: '中' },
                    { lat: 22.9800, lng: 102.1500, type: '偷猎', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'yangtze_giant_softshell_turtle',
        name: '斑鳖',
        scientificName: 'Rafetus swinhoei',
        level: 'CR',
        levelName: '极危（功能性灭绝）',
        habitat: '河流、湖泊',
        distribution: '曾分布于长江、珠江、红河等流域（现仅存人工种群）',
        type: '爬行类',
        coordinates: [
            { lat: 31.8000, lng: 120.8000 }, // 江苏太湖（历史分布）
            { lat: 23.8000, lng: 113.8000 }, // 广东珠江（历史分布）
            { lat: 22.8000, lng: 101.8000 }  // 云南红河（历史分布）
        ],
        population: '人工繁育种群约5只（野外功能性灭绝）',
        habitatArea: '0 km²（野外）',
        conservationMeasures: '人工繁育、栖息地评估、重引入准备',
        threats: [
            '野外种群灭绝',
            '人工种群近亲繁殖',
            '栖息地丧失',
            '水污染'
        ],
        description: '斑鳖是鳖科斑鳖属爬行动物，是世界上最大的淡水鳖类，也是中国特有珍稀物种。曾广泛分布于长江、珠江、红河等流域，以鱼类、甲壳类、软体动物为食，对水质和栖息地要求极高。是国家一级保护动物，目前已处于野外功能性灭绝状态。',
        story: '斑鳖的命运是中国水生生物保护的沉痛教训。20世纪50年代，斑鳖在长江流域较为常见，但由于河流开发、水污染、过度捕捞和偷猎，种群数量急剧下降。2000年后，已无确凿的野生斑鳖目击记录。截至2025年，全球仅存约5只人工繁育个体，野外种群已功能性灭绝。目前，相关机构正在开展人工繁育和栖息地评估工作，为未来的重引入做准备，但面临巨大挑战。',
        image: './image/斑鳖.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 50,
            '2000': 20,
            '2010': 5,
            '2020': 0,
            '2025': 0
        },
        populationHistory: {
            '1980': 200,
            '1990': 100,
            '2000': 50,
            '2010': 10,
            '2020': 5,
            '2025': 0
        },
        migrationRoutes: []
    },
    {
        id: 'hawksbill_turtle',
        name: '玳瑁',
        scientificName: 'Eretmochelys imbricata',
        level: 'CR',
        levelName: '极危',
        habitat: '海洋',
        distribution: '海南、广东、广西、福建、台湾（南海、东海海域）',
        type: '爬行类',
        coordinates: [
            { lat: 18.4000, lng: 109.5000 }, // 海南三亚
            { lat: 22.1000, lng: 113.5000 }, // 广东珠江口
            { lat: 24.5000, lng: 118.5000 }  // 福建厦门
        ],
        population: '野外约1000只（中国境内）',
        habitatArea: '20,000 km²',
        conservationMeasures: '海洋保护区、禁止捕捞、产卵地保护、反偷猎',
        threats: [
            '栖息地破坏',
            '非法捕捞',
            '海洋污染',
            '产卵地破坏',
            '龟壳贸易'
        ],
        description: '玳瑁是海龟科玳瑁属爬行动物，主要栖息于热带和亚热带海洋海域。以珊瑚、海绵、甲壳类为食，龟壳花纹美丽，是名贵的工艺品原料，因此遭到大量非法捕捞。是国家一级保护动物，也是全球极危爬行动物。',
        story: '玳瑁的保护是海洋爬行动物保护的重要案例。20世纪80年代，中国南海的玳瑁种群数量约有5000只，由于非法捕捞、海洋污染和产卵地破坏，种群数量急剧下降。1988年，玳瑁被列为国家一级保护动物，建立了三亚、珠江口等海洋保护区，禁止非法捕捞和龟壳贸易。通过加强执法、保护产卵地、改善海洋环境，到2025年，中国境内的野外种群数量已稳定在1000只左右，栖息地得到有效保护，种群呈现缓慢恢复趋势。',
        image: './image/玳瑁.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 40,
            '2010': 30,
            '2020': 35,
            '2025': 45
        },
        populationHistory: {
            '1980': 5000,
            '1990': 3000,
            '2000': 2000,
            '2010': 1500,
            '2020': 1200,
            '2025': 1000
        },
        migrationRoutes: [
            {
                name: '洄游与产卵迁移',
                points: [
                    { lat: 18.4000, lng: 109.5000 },
                    { lat: 19.4000, lng: 110.5000 },
                    { lat: 20.4000, lng: 111.5000 }
                ],
                season: '夏季',
                distance: '约300公里',
                threats: [
                    { lat: 18.9000, lng: 110.0000, type: '非法捕捞', level: '高' },
                    { lat: 19.9000, lng: 111.0000, type: '海洋污染', level: '中' },
                    { lat: 20.2000, lng: 111.3000, type: '产卵地破坏', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'green_turtle',
        name: '绿海龟',
        scientificName: 'Chelonia mydas',
        level: 'EN',
        levelName: '濒危',
        habitat: '海洋',
        distribution: '海南、广东、广西、福建、台湾（南海、东海海域）',
        type: '爬行类',
        coordinates: [
            { lat: 18.4000, lng: 109.5000 }, // 海南三亚
            { lat: 22.1000, lng: 113.5000 }, // 广东珠江口
            { lat: 24.5000, lng: 118.5000 }  // 福建厦门
        ],
        population: '野外约5000只（中国境内）',
        habitatArea: '50,000 km²',
        conservationMeasures: '海洋保护区、禁止捕捞、产卵地保护、种群监测',
        threats: [
            '栖息地破坏',
            '非法捕捞',
            '海洋污染',
            '产卵地破坏',
            '误捕'
        ],
        description: '绿海龟是海龟科海龟属爬行动物，主要栖息于热带和亚热带海洋海域。以海草、藻类为主要食物，是海洋生态系统的重要组成部分。每年夏季会返回出生地产卵，对产卵地的沙滩环境要求较高。是国家一级保护动物，也是全球濒危爬行动物。',
        story: '绿海龟的保护是海洋生态系统保护的重要组成部分。20世纪80年代，中国南海的绿海龟种群数量约有10000只，由于非法捕捞、海洋污染和产卵地破坏，种群数量持续下降。通过建立三亚、珠江口等海洋保护区，禁止非法捕捞，保护产卵地，改善海洋环境，到2025年，中国境内的野外种群数量已稳定在5000只左右，栖息地得到有效保护，种群呈现稳定恢复趋势。',
        image: './image/绿海龟.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 50,
            '2020': 55,
            '2025': 65
        },
        populationHistory: {
            '1980': 10000,
            '1990': 8000,
            '2000': 7000,
            '2010': 6000,
            '2020': 5500,
            '2025': 5000
        },
        migrationRoutes: [
            {
                name: '洄游与产卵迁移',
                points: [
                    { lat: 18.4000, lng: 109.5000 },
                    { lat: 19.4000, lng: 110.5000 },
                    { lat: 20.4000, lng: 111.5000 }
                ],
                season: '夏季',
                distance: '约350公里',
                threats: [
                    { lat: 18.9000, lng: 110.0000, type: '非法捕捞', level: '中' },
                    { lat: 19.9000, lng: 111.0000, type: '海洋污染', level: '中' },
                    { lat: 20.2000, lng: 111.3000, type: '产卵地破坏', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'burmese_star_turtle',
        name: '缅甸陆龟',
        scientificName: 'Geochelone platynota',
        level: 'CR',
        levelName: '极危',
        habitat: '森林、草原',
        distribution: '云南（西双版纳、德宏地区）',
        type: '爬行类',
        coordinates: [
            { lat: 22.0000, lng: 100.8000 }, // 云南西双版纳
            { lat: 24.0000, lng: 98.8000 }, // 云南德宏
            { lat: 23.0000, lng: 101.8000 }  // 云南普洱
        ],
        population: '野外约800只',
        habitatArea: '2,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、反偷猎、人工繁育',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '偷猎（宠物贸易）',
            '种群碎片化'
        ],
        description: '缅甸陆龟是陆龟科象龟属爬行动物，主要栖息于热带和亚热带的森林、草原和灌木丛。以植物的叶、花、果实为食，是典型的植食性陆龟。由于其外形美观，遭到大量非法捕捉用于宠物贸易，种群数量急剧下降。是国家一级保护动物，也是全球极危爬行动物。',
        story: '缅甸陆龟的保护是陆龟保护的典型案例。20世纪80年代，缅甸陆龟在云南南部较为常见，种群数量约有3000只，但由于森林砍伐、栖息地破坏和非法宠物贸易，种群数量急剧下降。通过建立西双版纳、德宏等自然保护区，加强反偷猎执法，开展人工繁育，到2025年，野外种群数量已稳定在800只左右，栖息地得到有效保护，非法贸易现象得到遏制。',
        image: './image/缅甸陆龟.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 40,
            '2010': 30,
            '2020': 45,
            '2025': 60
        },
        populationHistory: {
            '1980': 3000,
            '1990': 2000,
            '2000': 1500,
            '2010': 1000,
            '2020': 900,
            '2025': 800
        },
        migrationRoutes: [
            {
                name: '觅食与繁殖迁移',
                points: [
                    { lat: 22.0000, lng: 100.8000 },
                    { lat: 21.9500, lng: 100.8500 },
                    { lat: 21.9000, lng: 100.9000 }
                ],
                season: '秋季',
                distance: '约20公里',
                threats: [
                    { lat: 21.9800, lng: 100.8300, type: '森林砍伐', level: '中' },
                    { lat: 21.9200, lng: 100.8800, type: '偷猎', level: '高' },
                    { lat: 21.9500, lng: 100.8600, type: '人类活动', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'four-eyed_spotted_turtle',
        name: '四眼斑水龟',
        scientificName: 'Sacalia quadriocellata',
        level: 'EN',
        levelName: '濒危',
        habitat: '河流、湖泊、湿地',
        distribution: '广东、广西、海南、福建',
        type: '爬行类',
        coordinates: [
            { lat: 23.8000, lng: 113.8000 }, // 广东南岭
            { lat: 24.8000, lng: 109.8000 }, // 广西大瑶山
            { lat: 18.4000, lng: 109.5000 }  // 海南五指山
        ],
        population: '野外约1200只',
        habitatArea: '3,000 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、反偷猎、人工繁育',
        threats: [
            '栖息地破坏',
            '河流污染',
            '偷猎（宠物贸易）',
            '过度捕捞'
        ],
        description: '四眼斑水龟是龟科眼斑龟属爬行动物，俗称"四眼龟"，是中国特有珍稀龟类。主要栖息于山地河流、湖泊和湿地，以昆虫、小型无脊椎动物和植物为食。头部有四个眼状斑纹，外形独特，因此遭到大量非法捕捉用于宠物贸易。是国家二级保护动物，也是全球濒危爬行动物。',
        story: '四眼斑水龟的保护是淡水龟类保护的重要案例。20世纪80年代，四眼斑水龟在华南地区较为常见，种群数量约有5000只，但由于栖息地破坏、河流污染和非法宠物贸易，种群数量急剧下降。通过建立南岭、大瑶山等自然保护区，加强反偷猎执法和水质治理，开展人工繁育，到2025年，野外种群数量已稳定在1200只左右，栖息地得到有效保护，种群呈现缓慢恢复趋势。',
        image: './image/四眼斑水龟.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 40,
            '2020': 55,
            '2025': 70
        },
        populationHistory: {
            '1980': 5000,
            '1990': 4000,
            '2000': 3000,
            '2010': 1500,
            '2020': 1300,
            '2025': 1200
        },
        migrationRoutes: [
            {
                name: '河流周边迁移',
                points: [
                    { lat: 23.8000, lng: 113.8000 },
                    { lat: 23.7500, lng: 113.8500 },
                    { lat: 23.7000, lng: 113.9000 }
                ],
                season: '春季',
                distance: '约15公里',
                threats: [
                    { lat: 23.7800, lng: 113.8300, type: '河流开发', level: '中' },
                    { lat: 23.7200, lng: 113.8800, type: '水污染', level: '低' },
                    { lat: 23.7500, lng: 113.8600, type: '偷猎', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'yingde_leaf-toed_gecko',
        name: '英德睑虎',
        scientificName: 'Goniurosaurus yingdeensis',
        level: 'CR',
        levelName: '极危',
        habitat: '森林、岩石区',
        distribution: '广东英德（特有分布）',
        type: '爬行类',
        coordinates: [
            { lat: 24.1000, lng: 113.4000 }, // 广东英德石门台
            { lat: 24.0500, lng: 113.4500 }, // 广东英德波罗
            { lat: 24.0000, lng: 113.5000 }  // 广东英德沙口
        ],
        population: '野外约500只',
        habitatArea: '500 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、种群监测、反偷猎',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '岩石开采',
            '偷猎（宠物贸易）',
            '种群碎片化'
        ],
        description: '英德睑虎是睑虎科睑虎属爬行动物，是中国特有珍稀物种，仅分布于广东英德地区。主要栖息于山地森林的岩石区和树洞，夜行性，以昆虫为食。外形美观，皮肤光滑，颜色鲜艳，因此遭到非法捕捉用于宠物贸易。是国家一级保护动物，也是全球极危爬行动物。',
        story: '英德睑虎的保护是狭域特有爬行动物保护的关键案例。该物种于2008年被发现，由于分布范围狭窄，栖息地破坏和非法宠物贸易，种群数量一直处于较低水平。通过建立英德石门台自然保护区，实施栖息地恢复和反偷猎行动，加强种群监测，到2025年，野外种群数量已稳定在500只左右，栖息地得到有效保护，避免了灭绝风险。',
        image: './image/英德睑虎.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 90,
            '2000': 70,
            '2010': 50,
            '2020': 60,
            '2025': 70
        },
        populationHistory: {
            '1980': 1000,
            '1990': 900,
            '2000': 700,
            '2010': 600,
            '2020': 550,
            '2025': 500
        },
        migrationRoutes: [
            {
                name: '岩石区与森林迁移',
                points: [
                    { lat: 24.1000, lng: 113.4000 },
                    { lat: 24.0800, lng: 113.4200 },
                    { lat: 24.0600, lng: 113.4400 }
                ],
                season: '夏季',
                distance: '约8公里',
                threats: [
                    { lat: 24.0900, lng: 113.4100, type: '岩石开采', level: '高' },
                    { lat: 24.0700, lng: 113.4300, type: '森林砍伐', level: '中' },
                    { lat: 24.0600, lng: 113.4400, type: '偷猎', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'bawangling_leaf-toed_gecko',
        name: '霸王岭睑虎',
        scientificName: 'Goniurosaurus bawanglingensis',
        level: 'CR',
        levelName: '极危',
        habitat: '森林、岩石区',
        distribution: '海南霸王岭（特有分布）',
        type: '爬行类',
        coordinates: [
            { lat: 19.1000, lng: 109.1000 }, // 海南霸王岭核心区
            { lat: 19.0500, lng: 109.1500 }, // 海南霸王岭斧头岭
            { lat: 19.0000, lng: 109.2000 }  // 海南霸王岭猴猕岭
        ],
        population: '野外约600只',
        habitatArea: '600 km²',
        conservationMeasures: '自然保护区保护、栖息地恢复、种群监测、反偷猎',
        threats: [
            '栖息地破坏',
            '森林砍伐',
            '岩石开采',
            '偷猎（宠物贸易）',
            '种群碎片化'
        ],
        description: '霸王岭睑虎是睑虎科睑虎属爬行动物，是中国特有珍稀物种，仅分布于海南霸王岭地区。主要栖息于热带山地森林的岩石区和树洞，夜行性，以昆虫为食。身体上有独特的斑纹，外形美观，因此遭到非法捕捉用于宠物贸易。是国家一级保护动物，也是全球极危爬行动物。',
        story: '霸王岭睑虎的保护是海南特有爬行动物保护的关键案例。该物种于2000年被发现，由于分布范围狭窄，栖息地破坏和非法宠物贸易，种群数量急剧下降。通过建立霸王岭国家级自然保护区，实施栖息地恢复和反偷猎行动，加强种群监测，到2025年，野外种群数量已稳定在600只左右，栖息地得到有效保护，避免了灭绝风险。',
        image: './image/霸王岭睑虎.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 90,
            '2000': 70,
            '2010': 50,
            '2020': 65,
            '2025': 75
        },
        populationHistory: {
            '1980': 1200,
            '1990': 1000,
            '2000': 800,
            '2010': 700,
            '2020': 650,
            '2025': 600
        },
        migrationRoutes: [
            {
                name: '岩石区与森林迁移',
                points: [
                    { lat: 19.1000, lng: 109.1000 },
                    { lat: 19.0800, lng: 109.1200 },
                    { lat: 19.0600, lng: 109.1400 }
                ],
                season: '夏季',
                distance: '约10公里',
                threats: [
                    { lat: 19.0900, lng: 109.1100, type: '岩石开采', level: '高' },
                    { lat: 19.0700, lng: 109.1300, type: '森林砍伐', level: '中' },
                    { lat: 19.0600, lng: 109.1400, type: '偷猎', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'giant_salamander',
        name: '大鲵',
        scientificName: 'Andrias davidianus',
        level: 'CR',
        levelName: '极危',
        habitat: '河流、溪流',
        distribution: '陕西、四川、重庆、湖北、湖南、贵州等多地',
        type: '两栖类',
        coordinates: [
            { lat: 33.8000, lng: 107.9000 }, // 陕西汉中
            { lat: 30.8000, lng: 103.9000 }, // 四川雅安
            { lat: 29.8000, lng: 110.8000 }  // 湖南张家界
        ],
        population: '野外约5000只',
        habitatArea: '8,000 km²',
        conservationMeasures: '自然保护区、人工繁育、栖息地恢复、禁捕',
        threats: [
            '过度捕捞（食用、药用）',
            '栖息地破坏',
            '水污染',
            '非法贸易'
        ],
        description: '大鲵是隐鳃鲵科大鲵属两栖动物，是中国特有的珍稀物种，也是世界上最大的两栖动物。栖息于山区溪流的岩洞中，以鱼类、甲壳类、两栖类为食，对水质和栖息环境要求极高。',
        story: '大鲵的保护是两栖动物保护的重点工程。20世纪80年代，大鲵在南方山区广泛分布，但由于过度捕捞、栖息地破坏和水污染，种群数量急剧下降。2004年，大鲵被列为国家二级保护动物，随后升级为一级保护动物。通过建立多个自然保护区、开展人工繁育和放归、加强执法打击非法捕捞，到2025年，野外种群数量已恢复至5000只左右，核心栖息地得到有效保护。',
        image: './image/大鲵.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 60,
            '2000': 30,
            '2010': 20,
            '2020': 35,
            '2025': 50
        },
        populationHistory: {
            '1980': 30000,
            '1990': 15000,
            '2000': 8000,
            '2010': 6000,
            '2020': 5500,
            '2025': 5000
        },
        migrationRoutes: [
            {
                name: '溪流洄游',
                points: [
                    { lat: 33.8000, lng: 107.9000 },
                    { lat: 33.7500, lng: 107.9500 },
                    { lat: 33.7000, lng: 108.0000 }
                ],
                season: '春季',
                distance: '约8公里',
                threats: [
                    { lat: 33.7800, lng: 107.9300, type: '水电站建设', level: '高' },
                    { lat: 33.7200, lng: 107.9800, type: '溪流污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'chinese_giant_frog',
        name: '棘胸蛙',
        scientificName: 'Quasipaa spinosa',
        level: 'EN',
        levelName: '濒危',
        habitat: '山区溪流、瀑布',
        distribution: '福建、江西、广东、广西、贵州、云南等南方省份',
        type: '两栖类',
        coordinates: [
            { lat: 25.8000, lng: 117.8000 }, // 福建武夷山
            { lat: 24.8000, lng: 113.8000 }, // 广东丹霞山
            { lat: 26.8000, lng: 106.8000 }  // 贵州雷公山
        ],
        population: '野外约10000只',
        habitatArea: '12,000 km²',
        conservationMeasures: '栖息地保护、禁捕、人工繁育、社区共管',
        threats: [
            '过度捕捞（食用）',
            '栖息地破碎化',
            '农药污染',
            '非法贸易'
        ],
        description: '棘胸蛙是叉舌蛙科棘胸蛙属两栖动物，俗称"石蛙"。栖息于海拔600-1500米的山区溪流岩石间，以昆虫、小型无脊椎动物为食，对生态环境变化敏感，是森林溪流生态系统的指示物种。',
        story: '棘胸蛙的保护是南方山区两栖动物保护的典型案例。20世纪90年代，由于其肉质鲜美，棘胸蛙遭到大规模非法捕捞，加上山区开发导致栖息地破坏，种群数量急剧下降。2015年，棘胸蛙被列入濒危物种红色名录，通过建立保护小区、实施禁捕令、开展人工繁育技术研究，到2025年，野外种群数量已恢复至10000只左右，核心分布区的种群结构趋于稳定。',
        image: './image/棘胸蛙.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 40,
            '2010': 30,
            '2020': 45,
            '2025': 65
        },
        populationHistory: {
            '1980': 50000,
            '1990': 30000,
            '2000': 15000,
            '2010': 12000,
            '2020': 11000,
            '2025': 10000
        },
        migrationRoutes: [
            {
                name: '垂直分布迁移',
                points: [
                    { lat: 25.8000, lng: 117.8000 },
                    { lat: 25.7800, lng: 117.8200 },
                    { lat: 25.7600, lng: 117.8400 }
                ],
                season: '夏季',
                distance: '约5公里',
                threats: [
                    { lat: 25.7900, lng: 117.8100, type: '山地开发', level: '中' },
                    { lat: 25.7700, lng: 117.8300, type: '农药流失', level: '高' }
                ]
            }
        ]
    },
    {
        id: 'yunnan_narrow_mouthed_frog',
        name: '云南小狭口蛙',
        scientificName: 'Gastrophryne yunnanensis',
        level: 'VU',
        levelName: '易危',
        habitat: '热带雨林、季雨林、沼泽',
        distribution: '云南南部（西双版纳、普洱、临沧）',
        type: '两栖类',
        coordinates: [
            { lat: 22.0000, lng: 100.8000 }, // 云南西双版纳
            { lat: 23.0000, lng: 101.8000 }, // 云南普洱
            { lat: 24.0000, lng: 100.0000 }  // 云南临沧
        ],
        population: '野外约8000只',
        habitatArea: '5,000 km²',
        conservationMeasures: '热带雨林保护、湿地恢复、种群监测',
        threats: [
            '栖息地破坏（雨林砍伐）',
            '农业扩张',
            '气候变化',
            '栖息地碎片化'
        ],
        description: '云南小狭口蛙是姬蛙科小狭口蛙属两栖动物，为中国特有物种。栖息于海拔100-1200米的热带雨林林下、沼泽地和稻田边，以蚂蚁、白蚁等小型昆虫为食，繁殖依赖临时水体。',
        story: '云南小狭口蛙的保护是热带雨林两栖动物保护的重要组成部分。20世纪80年代，云南南部热带雨林破坏严重，导致其栖息地急剧缩小，种群数量持续下降。通过建立西双版纳、普洱等多个国家级自然保护区，实施热带雨林保护和恢复工程，限制农业扩张，到2025年，野外种群数量已稳定在8000只左右，栖息地碎片化趋势得到遏制，种群呈现缓慢恢复态势。',
        image: './image/云南小狭口蛙.png',
        habitatChange: {
            '1980': 100,
            '1990': 65,
            '2000': 50,
            '2010': 45,
            '2020': 55,
            '2025': 70
        },
        populationHistory: {
            '1980': 20000,
            '1990': 15000,
            '2000': 10000,
            '2010': 9000,
            '2020': 8500,
            '2025': 8000
        },
        migrationRoutes: [
            {
                name: '繁殖迁移',
                points: [
                    { lat: 22.0000, lng: 100.8000 },
                    { lat: 21.9800, lng: 100.8200 },
                    { lat: 21.9600, lng: 100.8400 }
                ],
                season: '雨季（5-6月）',
                distance: '约3公里',
                threats: [
                    { lat: 21.9900, lng: 100.8100, type: '雨林开垦', level: '高' },
                    { lat: 21.9700, lng: 100.8300, type: '水体污染', level: '中' }
                ]
            }
        ]
    },
    {
        id: 'chinese_fire_bellied_toad',
        name: '东方铃蟾',
        scientificName: 'Bombina orientalis',
        level: 'NT',
        levelName: '近危',
        habitat: '山地池塘、沼泽、稻田',
        distribution: '黑龙江、吉林、辽宁、河北、山东、江苏等东北及华北地区',
        type: '两栖类',
        coordinates: [
            { lat: 45.8000, lng: 126.8000 }, // 黑龙江镜泊湖
            { lat: 43.8000, lng: 125.8000 }, // 吉林长白山
            { lat: 37.8000, lng: 118.8000 }  // 山东泰山
        ],
        population: '野外约15000只',
        habitatArea: '20,000 km²',
        conservationMeasures: '湿地保护、农田生态改善、种群监测',
        threats: [
            '栖息地丧失（池塘填埋）',
            '农业污染',
            '城市化扩张',
            '外来物种入侵'
        ],
        description: '东方铃蟾是铃蟾科铃蟾属两栖动物，俗称"火腹蟾蜍"。皮肤粗糙，腹部呈鲜艳的橙红色并带有黑色斑点，具有警戒色。栖息于海拔50-1800米的山地静水水域，以昆虫、螺类等为食，对环境变化较为敏感。',
        story: '东方铃蟾的保护是北方两栖动物保护的典型案例。20世纪90年代，由于城市化进程加快和农业污染加剧，其栖息地大量丧失，种群数量逐渐下降。通过开展湿地保护修复、推广生态农业减少农药使用、建立监测点，到2025年，野外种群数量已恢复至15000只左右，分布范围有所扩大，成为北方湿地生态系统健康的指示物种。',
        image: './image/东方铃蟾.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 80,
            '2000': 60,
            '2010': 55,
            '2020': 75,
            '2025': 90
        },
        populationHistory: {
            '1980': 30000,
            '1990': 25000,
            '2000': 20000,
            '2010': 18000,
            '2020': 16000,
            '2025': 15000
        },
        migrationRoutes: [
            {
                name: '越冬迁移',
                points: [
                    { lat: 45.8000, lng: 126.8000 },
                    { lat: 45.7800, lng: 126.8200 },
                    { lat: 45.7600, lng: 126.8400 }
                ],
                season: '秋季（10月）',
                distance: '约2公里',
                threats: [
                    { lat: 45.7900, lng: 126.8100, type: '湿地填埋', level: '中' },
                    { lat: 45.7700, lng: 126.8300, type: '道路阻隔', level: '低' }
                ]
            }
        ]
    },
    {
        id: 'sichuan_warty_newt',
        name: '四川疣螈',
        scientificName: 'Tylototriton taliangensis',
        level: 'EN',
        levelName: '濒危',
        habitat: '高山草甸、沼泽、溪流',
        distribution: '四川西南部（凉山、攀枝花）、云南北部',
        type: '两栖类',
        coordinates: [
            { lat: 27.8000, lng: 102.8000 }, // 四川凉山
            { lat: 26.8000, lng: 101.8000 }, // 四川攀枝花
            { lat: 28.8000, lng: 103.8000 }  // 云南昭通
        ],
        population: '野外约6000只',
        habitatArea: '6,000 km²',
        conservationMeasures: '高山湿地保护、禁捕、栖息地恢复、人工繁育',
        threats: [
            '栖息地破坏（草甸开垦）',
            '非法捕捉（宠物贸易）',
            '气候变化（干旱）',
            '溪流干涸'
        ],
        description: '四川疣螈是蝾螈科疣螈属两栖动物，为中国特有物种。栖息于海拔1800-3200米的高山草甸、沼泽和溪流边，皮肤粗糙带有疣粒，以昆虫、蠕虫等为食，繁殖期依赖清洁的溪流环境。',
        story: '四川疣螈的保护是高山两栖动物保护的关键案例。20世纪90年代，由于高山草甸开垦、非法捕捉用于宠物贸易，其种群数量急剧下降。2010年，四川疣螈被列为国家二级保护动物，通过建立高山湿地保护区、加强执法打击非法贸易、实施溪流生态修复，到2025年，野外种群数量已恢复至6000只左右，核心栖息地的生态环境得到显著改善。',
        image: './image/四川疣螈.jpg',
        habitatChange: {
            '1980': 100,
            '1990': 70,
            '2000': 40,
            '2010': 30,
            '2020': 45,
            '2025': 60
        },
        populationHistory: {
            '1980': 20000,
            '1990': 15000,
            '2000': 10000,
            '2010': 8000,
            '2020': 7000,
            '2025': 6000
        },
        migrationRoutes: [
            {
                name: '繁殖洄游',
                points: [
                    { lat: 27.8000, lng: 102.8000 },
                    { lat: 27.7800, lng: 102.8200 },
                    { lat: 27.7600, lng: 102.8400 }
                ],
                season: '春季（4-5月）',
                distance: '约4公里',
                threats: [
                    { lat: 27.7900, lng: 102.8100, type: '草甸开垦', level: '高' },
                    { lat: 27.7700, lng: 102.8300, type: '非法捕捉', level: '中' }
                ]
            }
        ]
    }
];

// 存储实体对象
const animalEntities = {}; // 存储所有动物的Cesium实体（栖息地、标记、迁徙路线等）
let currentYear = 2025; // 当前时间轴年份（默认2025年）
let currentView = 'overview'; // 当前视图模式（默认"概览"模式）
let currentAnimal = null; // 当前选中的动物（默认无选中）

// 创建动物栖息地可视化
function createAnimalEntities() { // 初始化所有动物的Cesium可视化实体
    animalsData.forEach(animal => { // 遍历所有动物数据
        animalEntities[animal.id] = []; // 为当前动物初始化实体数组（存储其相关所有Cesium实体）
        
        // 根据保护级别设置颜色
        let color; // 存储当前动物的颜色（按保护级别区分）
        switch(animal.level) { // 根据动物濒危等级切换颜色
            case 'CR':
                color = Cesium.Color.RED; // 极危 - 红色
                break;
            case 'EN':
                color = Cesium.Color.ORANGE; // 濒危 - 橙色
                break;
            case 'VU':
                color = Cesium.Color.YELLOW; // 易危 - 黄色
                break;
            case 'NT':
                color = Cesium.Color.GREEN; // 近危 - 绿色
                break;
            default:
                color = Cesium.Color.GRAY; // 其他/无数据 - 灰色
        }
        
        animal.coordinates.forEach(coord => { // 遍历当前动物的所有分布坐标
            // 计算栖息地范围大小（基于历史变化数据）
            const scaleFactor = animal.habitatChange[currentYear.toString()] / 100; // 计算缩放因子（当前年份栖息地面积/基准值）
            const radius = 50000 * scaleFactor; // 基础半径50km，按缩放因子调整实际半径
            
            // 创建栖息地范围（圆形）
            const habitatCircle = viewer.entities.add({ // 向Cesium添加栖息地圆形实体
                name: animal.name, // 实体名称（动物名称）
                position: Cesium.Cartesian3.fromDegrees(coord.lng, coord.lat), // 实体位置（当前坐标经纬度转换）
                ellipse: { // 圆形配置（椭圆的长短轴相等即为圆形）
                    semiMinorAxis: radius, // 短轴半径（等于半径）
                    semiMajorAxis: radius, // 长轴半径（等于半径）
                    height: 0, // 高度（地面高度，0米）
                    material: color.withAlpha(0.2), // 材质（对应颜色+0.2透明度）
                    outline: true, // 显示边框
                    outlineColor: color, // 边框颜色（与填充色一致）
                    outlineWidth: 1 // 边框宽度（1px）
                },
                properties: { // 自定义属性（存储动物关联信息，用于后续交互）
                    animalId: animal.id, // 动物ID
                    level: animal.level, // 濒危等级
                    habitat: animal.habitat // 栖息地类型
                }
            });
            
            // 创建动物标记
            const animalMarker = viewer.entities.add({ // 向Cesium添加动物图标标记实体
                name: animal.name, // 实体名称（动物名称）
                position: Cesium.Cartesian3.fromDegrees(coord.lng, coord.lat, 10000), // 实体位置（坐标经纬度+10000米高度）
                billboard: { // 图标配置（Billboard）
                    image: animal.image || './image/大熊猫.jpg', // 图标图片（优先使用动物自带图片，无则用默认图）
                    width: 80, // 增大图标尺寸（宽度80px）
                    height: 80, // 增大图标尺寸（高度80px）
                    scale: 1.2, // 进一步放大（缩放比例1.2）
                    verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式（底部对齐，避免图标遮挡位置点）
                    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 500000), // 距离显示条件（0-500公里内可见）
                    pixelOffset: new Cesium.Cartesian2(0, 0), // 像素偏移（无偏移）
                    translucencyByDistance: undefined, // 禁用透明度随距离变化
                    // 确保图标在地形上方正确显示
                    heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND // 高度参考（相对于地面高度）
                },
                label: { // 图标下方文本标签配置
                    text: animal.name, // 标签文本（动物名称）
                    font: '16px Inter', // 字体（16号Inter字体）
                    fillColor: Cesium.Color.WHITE, // 文本填充色（白色）
                    outlineColor: Cesium.Color.BLACK, // 文本边框色（黑色）
                    outlineWidth: 2, // 文本边框宽度（2px，增强可读性）
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 文本样式（填充+边框）
                    verticalOrigin: Cesium.VerticalOrigin.TOP, // 垂直对齐方式（顶部对齐，在图标下方）
                    pixelOffset: new Cesium.Cartesian2(0, 30), // 像素偏移（向下30px，与图标间距）
                    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 500000) // 距离显示条件（0-500公里内可见）
                },
                properties: { // 自定义属性（存储动物关联信息）
                    animalId: animal.id, // 动物ID
                    level: animal.level, // 濒危等级
                    habitat: animal.habitat // 栖息地类型
                }
            });
            
            animalEntities[animal.id].push({ // 将当前动物的栖息地圆形和图标标记添加到实体数组
                habitatCircle, // 栖息地圆形实体
                animalMarker // 动物图标标记实体
            });
            
            // 如果有迁徙路线，创建迁徙路线
            if (animal.migrationRoutes && animal.migrationRoutes.length > 0) { // 若当前动物存在迁徙路线数据
                animal.migrationRoutes.forEach(route => { // 遍历每条迁徙路线
                    if (route.points && route.points.length > 1) { // 若路线包含至少2个点（构成有效路线）
                        // 创建迁徙路线
                        const positions = route.points.map(point => // 将路线点经纬度转换为Cesium坐标（高度5000米）
                            Cesium.Cartesian3.fromDegrees(point.lng, point.lat, 5000)
                        );
                        
                        const migrationRoute = viewer.entities.add({ // 向Cesium添加迁徙路线实体（折线）
                            name: `${animal.name} 迁徙路线`, // 实体名称（动物名称+迁徙路线）
                            polyline: { // 折线配置
                                positions: positions, // 折线顶点坐标数组
                                width: 5, // 增加线宽（5px）
                                clampToGround: true, // 贴地显示（适应地形起伏）
                                material: new Cesium.PolylineGlowMaterialProperty({ // 发光材质
                                    glowPower: 0.3, // 增强发光效果（发光强度0.3）
                                    color: color.withAlpha(0.9) // 发光颜色（对应动物颜色+0.9透明度）
                                }),
                                depthFailMaterial: new Cesium.PolylineGlowMaterialProperty({ // 地形遮挡时的材质（避免路线被地形挡住）
                                    glowPower: 0.4, // 增强地形下方的发光效果（发光强度0.4）
                                    color: color.withAlpha(0.7) // 地形下方颜色（对应动物颜色+0.7透明度）
                                })
                            },
                            properties: { // 自定义属性（存储迁徙路线关联信息）
                                animalId: animal.id, // 动物ID
                                routeName: route.name, // 路线名称
                                season: route.season, // 迁徙季节
                                distance: route.distance // 迁徙距离
                            }
                        });
                        
                        // 创建路线起点和终点标记
                        const startPoint = viewer.entities.add({ // 向Cesium添加路线起点标记实体
                            name: `${animal.name} 迁徙起点`, // 实体名称（动物名称+迁徙起点）
                            position: positions[0], // 起点位置（路线第一个点坐标）
                            point: { // 点样式配置
                                pixelSize: 16, // 增加大小（16px）
                                color: Cesium.Color.LIME, // 颜色（酸橙绿）
                                outlineColor: Cesium.Color.WHITE, // 边框颜色（白色）
                                outlineWidth: 3, // 边框宽度（3px）
                                heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND, // 高度参考（相对于地面）
                                translucencyByDistance: undefined, // 禁用透明度随距离变化
                                scaleByDistance: undefined // 禁用缩放随距离变化
                            },
                            label: { // 起点文本标签配置
                                text: '起点', // 标签文本（"起点"）
                                font: '12px Inter', // 字体（12号Inter字体）
                                fillColor: Cesium.Color.WHITE, // 文本填充色（白色）
                                outlineColor: Cesium.Color.BLACK, // 文本边框色（黑色）
                                outlineWidth: 1, // 文本边框宽度（1px）
                                style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 文本样式（填充+边框）
                                verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式（底部对齐，在点上方）
                                pixelOffset: new Cesium.Cartesian2(0, -10) // 像素偏移（向上10px，与点间距）
                            },
                            properties: { // 自定义属性（存储关联信息）
                                animalId: animal.id // 动物ID
                            }
                        });
                        
                        const endPoint = viewer.entities.add({ // 向Cesium添加路线终点标记实体
                            name: `${animal.name} 迁徙终点`, // 实体名称（动物名称+迁徙终点）
                            position: positions[positions.length - 1], // 终点位置（路线最后一个点坐标）
                            point: { // 点样式配置
                                pixelSize: 16, // 增加大小（16px）
                                color: Cesium.Color.RED, // 颜色（红色）
                                outlineColor: Cesium.Color.WHITE, // 边框颜色（白色）
                                outlineWidth: 3, // 边框宽度（3px）
                                heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND, // 高度参考（相对于地面）
                                translucencyByDistance: undefined, // 禁用透明度随距离变化
                                scaleByDistance: undefined // 禁用缩放随距离变化
                            },
                            label: { // 终点文本标签配置
                                text: '终点', // 标签文本（"终点"）
                                font: '12px Inter', // 字体（12号Inter字体）
                                fillColor: Cesium.Color.WHITE, // 文本填充色（白色）
                                outlineColor: Cesium.Color.BLACK, // 文本边框色（黑色）
                                outlineWidth: 1, // 文本边框宽度（1px）
                                style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 文本样式（填充+边框）
                                verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式（底部对齐，在点上方）
                                pixelOffset: new Cesium.Cartesian2(0, -10) // 像素偏移（向上10px，与点间距）
                            },
                            properties: { // 自定义属性（存储关联信息）
                                animalId: animal.id // 动物ID
                            }
                        });
                        
                        // 创建威胁点
                        if (route.threats && route.threats.length > 0) { // 若路线存在威胁点数据
                            route.threats.forEach(threat => { // 遍历每个威胁点
                                const threatPosition = Cesium.Cartesian3.fromDegrees(threat.lng, threat.lat, 5000); // 威胁点坐标（经纬度+5000米高度）
                                
                                // 根据威胁级别设置颜色
                                let threatColor; // 存储威胁点颜色（按威胁级别区分）
                                switch(threat.level) { // 根据威胁级别切换颜色
                                    case '高':
                                        threatColor = Cesium.Color.RED; // 高威胁 - 红色
                                        break;
                                    case '中':
                                        threatColor = Cesium.Color.ORANGE; // 中威胁 - 橙色
                                        break;
                                    case '低':
                                        threatColor = Cesium.Color.YELLOW; // 低威胁 - 黄色
                                        break;
                                    default:
                                        threatColor = Cesium.Color.GRAY; // 其他 - 灰色
                                }
                                
                                const threatPoint = viewer.entities.add({ // 向Cesium添加威胁点实体
                                    name: `${animal.name} 威胁点`, // 实体名称（动物名称+威胁点）
                                    position: threatPosition, // 威胁点位置
                                    point: { // 点样式配置
                                        pixelSize: 10, // 大小（10px）
                                        color: threatColor, // 颜色（按威胁级别）
                                        outlineColor: Cesium.Color.WHITE, // 边框颜色（白色）
                                        outlineWidth: 2 // 边框宽度（2px）
                                    },
                                    label: { // 威胁点文本标签配置
                                        text: `${threat.type} (${threat.level})`, // 标签文本（威胁类型+威胁级别）
                                        font: '12px Inter', // 字体（12号Inter字体）
                                        fillColor: Cesium.Color.WHITE, // 文本填充色（白色）
                                        outlineColor: Cesium.Color.BLACK, // 文本边框色（黑色）
                                        outlineWidth: 1, // 文本边框宽度（1px）
                                        style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 文本样式（填充+边框）
                                        verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式（底部对齐，在点上方）
                                        pixelOffset: new Cesium.Cartesian2(0, -10) // 像素偏移（向上10px，与点间距）
                                    },
                                    properties: { // 自定义属性（存储威胁点关联信息）
                                        animalId: animal.id, // 动物ID
                                        threatType: threat.type, // 威胁类型
                                        threatLevel: threat.level // 威胁级别
                                    }
                                });
                            });
                        }
                        
                        animalEntities[animal.id].push({ // 将当前路线的相关实体添加到动物实体数组
                            migrationRoute, // 迁徙路线实体
                            startPoint, // 起点标记实体
                            endPoint // 终点标记实体
                        });
                    }
                });
            }
        });
    });
}

// 更新栖息地范围（根据时间轴）
function updateHabitatByYear(year) { // 根据选中年份更新所有动物的栖息地范围大小
    currentYear = year; // 更新当前年份为选中年份
    
    animalsData.forEach(animal => { // 遍历所有动物数据
        const entities = animalEntities[animal.id]; // 获取当前动物的所有Cesium实体
        if (!entities) return; // 若实体不存在，跳过
        
        entities.forEach(entity => { // 遍历当前动物的每个实体
            if (entity.habitatCircle) { // 若实体是栖息地圆形
                // 计算栖息地范围大小（基于历史变化数据）
                const scaleFactor = animal.habitatChange[year.toString()] / 100; // 计算当前年份的缩放因子
                const radius = 50000 * scaleFactor; // 计算当前年份的栖息地半径（基础50km×缩放因子）
                
                // 更新栖息地范围
                entity.habitatCircle.ellipse.semiMinorAxis = radius; // 更新短轴半径
                entity.habitatCircle.ellipse.semiMajorAxis = radius; // 更新长轴半径（保持圆形）
            }
        });
    });
    
document.getElementById('timelineYear').textContent = year; // 更新页面时间轴年份显示文本
}

// 生成动物列表
function generateAnimalList() { // 在侧边栏生成按类型分组的动物列表
    const animalList = document.getElementById('animalList'); // 获取动物列表容器DOM元素
    animalList.innerHTML = ''; // 清空容器（避免重复生成）
    
    // 按类型分组
    const animalsByType = {}; // 存储按动物类型分组的数据（键：类型名，值：该类型下的动物数组）
    animalsData.forEach(animal => { // 遍历所有动物数据
        const type = animal.type || '其他'; // 获取动物类型（无类型则归为"其他"）
        if (!animalsByType[type]) { // 若该类型尚未在分组对象中
            animalsByType[type] = []; // 初始化该类型的动物数组
        }
        animalsByType[type].push(animal); // 将当前动物添加到对应类型数组
    });
    
    // 创建分组标题并显示动物
    Object.entries(animalsByType).forEach(([type, animals]) => { // 遍历分组后的动物类型和对应动物
        // 创建分组标题
        const typeHeader = document.createElement('div'); // 创建分组标题DOM元素
        typeHeader.className = 'animal-type-header expanded'; // 设置类名（控制样式+初始展开状态）
        typeHeader.innerHTML = `<span class="expand-icon">▼</span> ${type} (${animals.length})`; // 标题内容（展开图标+类型名+动物数量）
        animalList.appendChild(typeHeader); // 将标题添加到动物列表容器
        
        // 创建分组容器
        const typeContainer = document.createElement('div'); // 创建分组内容容器DOM元素
        typeContainer.className = 'animal-type-container expanded'; // 设置类名（控制样式+初始展开状态）
        animalList.appendChild(typeContainer); // 将内容容器添加到动物列表容器
        
        // 添加点击展开/收缩功能
        typeHeader.addEventListener('click', () => { // 为分组标题绑定点击事件（展开/收缩）
            const isExpanded = typeHeader.classList.contains('expanded'); // 判断当前是否为展开状态
            if (isExpanded) { // 若当前展开，执行收缩操作
                typeHeader.classList.remove('expanded'); // 移除展开类名
                typeContainer.classList.remove('expanded'); // 移除内容容器展开类名
                typeHeader.querySelector('.expand-icon').textContent = '▶'; // 切换展开图标为"▶"
            } else { // 若当前收缩，执行展开操作
                typeHeader.classList.add('expanded'); // 添加展开类名
                typeContainer.classList.add('expanded'); // 为内容容器添加展开类名
                typeHeader.querySelector('.expand-icon').textContent = '▼'; // 切换展开图标为"▼"
            }
        });
        
        // 添加该类型下的动物
        animals.forEach(animal => {// 遍历当前类型下的每个动物
            const item = document.createElement('div'); // 创建动物项DOM元素
            item.className = 'animal-item'; // 设置动物项类名（控制样式）
            item.dataset.id = animal.id; // 存储动物ID到data-id属性（用于后续交互）
            item.dataset.level = animal.level; // 存储濒危等级到data-level属性（用于筛选）
            item.dataset.habitat = animal.habitat; // 存储栖息地类型到data-habitat属性（用于筛选）
            // 设置动物项HTML结构（缩略图+名称+状态）
            item.innerHTML = `  
            
                <img src="${animal.image || './image/4.png'}" alt="${animal.name}" class="animal-thumbnail">
                <div class="animal-info">
                    <div class="animal-name">${animal.name}</div>
                    <div class="animal-status">${animal.level} · ${animal.levelName}</div>
                </div>
            `;
            
            item.addEventListener('click', () => selectAnimal(animal)); // 为动物项绑定点击事件（选中该动物）
            typeContainer.appendChild(item); // 将动物项添加到当前类型的内容容器
        });
    });
}


// 选择动物
function selectAnimal(animal) { // 选中动物的核心处理函数（更新状态、UI、地图视角等）
    // 更新当前选中的动物
    currentAnimal = animal; // 将全局当前选中动物变量设为当前点击动物
    
    // 更新动物列表样式
    document.querySelectorAll('.animal-item').forEach(item => { // 遍历所有动物项
        item.classList.remove('active'); // 移除所有动物项的"选中"样式
        if (item.dataset.id === animal.id) { // 若当前动物项是选中的动物
            item.classList.add('active'); // 为该动物项添加"选中"样式
        }
    });
    
    // 更新信息面板
    updateInfoPanel(animal); // 调用信息面板更新函数（显示选中动物的详细信息）
    
    // 聚焦到动物栖息地
    focusOnAnimal(animal); // 调用地图聚焦函数（相机飞行到选中动物的栖息地）
    
    // 高亮显示栖息地
    highlightAnimalHabitat(animal.id); // 调用栖息地高亮函数（突出显示选中动物的栖息地）
    
    // 显示信息面板
    document.getElementById('infoPanel').classList.add('open'); // 打开信息面板（添加"open"类名控制显示）
}

// 更新信息面板
function updateInfoPanel(animal) { // 更新信息面板内容（显示选中动物的详细信息）
    document.getElementById('animalLargeImage').src = animal.image; // 设置信息面板中的动物大图
    document.getElementById('animalLargeImage').alt = animal.name; // 设置大图alt属性（动物名称）
    
    document.getElementById('animalHeaderName').textContent = animal.name; // 设置信息面板头部的动物名称
    document.getElementById('animalHeaderScientific').textContent = animal.scientificName; // 设置头部的动物学名
    
    const statusBadge = document.getElementById('animalStatusBadge'); // 获取状态徽章DOM元素
    statusBadge.textContent = `${animal.levelName} (${animal.level})`; // 设置徽章文本（中文等级名+英文等级）
    statusBadge.className = 'animal-status-badge'; // 重置徽章类名（避免叠加）
    
    switch(animal.level) { // 根据濒危等级为徽章添加对应样式类
        case 'CR':
            statusBadge.classList.add('status-cr'); // 极危 - 添加极危样式类
            break;
        case 'EN':
            statusBadge.classList.add('status-en'); // 濒危 - 添加濒危样式类
            break;
        case 'VU':
            statusBadge.classList.add('status-vu'); // 易危 - 添加易危样式类
            break;
        case 'NT':
            statusBadge.classList.add('status-nt'); // 近危 - 添加近危样式类
            break;
    }
    
    document.getElementById('animalDescription').textContent = animal.description; // 设置动物描述文本
    document.getElementById('animalPopulation').textContent = animal.population; // 设置种群数量文本
    document.getElementById('animalDistribution').textContent = animal.distribution; // 设置分布区域文本
    document.getElementById('animalHabitat').textContent = animal.habitatArea; // 设置栖息地面积文本
    document.getElementById('animalConservation').textContent = animal.conservationMeasures; // 设置保护措施文本
    
    // 更新威胁因素列表
    const threatsList = document.getElementById('animalThreats'); // 获取威胁因素列表DOM元素
    threatsList.innerHTML = ''; // 清空列表（避免重复）
    animal.threats.forEach(threat => { // 遍历动物的威胁因素
        const li = document.createElement('li'); // 创建列表项DOM元素
        li.textContent = threat; // 设置列表项文本（威胁因素内容）
        threatsList.appendChild(li); // 将列表项添加到威胁因素列表
    });
    
    document.getElementById('animalStory').textContent = animal.story; // 设置保护故事文本
    
    // 更新种群变化图表
    updatePopulationChart(animal); // 调用种群变化图表更新函数（显示该动物的种群数量变化）
}

// 更新种群变化图表
function updatePopulationChart(animal) { // 生成/更新选中动物的种群数量变化折线图
    const ctx = document.getElementById('populationChart').getContext('2d'); // 获取图表canvas的绘图上下文
    
    // 销毁旧图表（安全检查）
    if (window.populationChart && typeof window.populationChart.destroy === 'function') { // 若存在旧图表且有销毁方法
        window.populationChart.destroy(); // 销毁旧图表（避免图表叠加）
    }
    
    // 创建新图表
    window.populationChart = new Chart(ctx, { // 使用Chart.js创建折线图，存储到全局变量
        type: 'line', // 图表类型（折线图）
        data: { // 图表数据
            labels: Object.keys(animal.populationHistory), // X轴标签（种群数据的年份）
            datasets: [{ // 数据集（种群数量）
                label: '种群数量', // 数据集标签
                data: Object.values(animal.populationHistory), // Y轴数据（对应年份的种群数量）
                borderColor: '#fff', // 折线颜色（白色）
                backgroundColor: 'rgba(255, 255, 255, 0.2)', // 填充颜色（白色半透明）
                borderWidth: 2, // 折线宽度（2px）
                tension: 0.3, // 折线平滑度（0.3，轻微平滑）
                fill: true // 启用填充（折线下方填充颜色）
            }]
        },
        options: { // 图表配置选项
            responsive: true, // 响应式（适配容器大小）
            maintainAspectRatio: false, // 不保持固定宽高比（允许容器控制大小）
            plugins: { // 插件配置
                legend: {
                    display: false // 隐藏图例（因只有一个数据集，无需图例）
                },
                tooltip: { // 提示框配置
                    mode: 'index', // 提示模式（按索引显示同X轴所有数据）
                    intersect: false, // 不要求鼠标与数据点精确相交
                    backgroundColor: 'rgba(0, 0, 0, 0.8)', // 提示框背景色（黑色半透明）
                    titleColor: '#fff', // 提示框标题颜色（白色）
                    bodyColor: '#fff', // 提示框内容颜色（白色）
                    borderColor: 'rgba(255, 255, 255, 0.2)', // 提示框边框色（白色半透明）
                    borderWidth: 1 // 提示框边框宽度（1px）
                }
            },
            scales: { // 坐标轴配置
                x: { // X轴（年份）
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)' // 网格线颜色（白色极淡透明）
                    },
                    ticks: {
                        color: 'rgba(255, 255, 255, 0.7)' // 刻度文本颜色（白色70%透明度）
                    }
                },
                y: { // Y轴（种群数量）
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)' // 网格线颜色（白色极淡透明）
                    },
                    ticks: {
                        color: 'rgba(255, 255, 255, 0.7)' // 刻度文本颜色（白色70%透明度）
                    }
                }
            }
        }
    });
}

// 聚焦到动物栖息地
function focusOnAnimal(animal) { // 控制Cesium相机飞行到选中动物的栖息地
    if (animal.coordinates && animal.coordinates.length > 0) { // 若动物存在分布坐标
        const coord = animal.coordinates[0]; // 取第一个分布坐标作为聚焦目标
        
        viewer.camera.flyTo({ // 相机飞行到目标位置（带动画）
            destination: Cesium.Cartesian3.fromDegrees(coord.lng, coord.lat, 50000), // 目标位置（坐标经纬度+50000米高度）
            orientation: { // 相机朝向
                heading: Cesium.Math.toRadians(0), // 水平朝向（0弧度=正北）
                pitch: Cesium.Math.toRadians(-70), // 俯视角（-70弧度，更垂直向下）
                roll: 0.0 // 翻滚角（0，水平状态）
            },
            duration: 1.5, // 飞行动画持续时间（1.5秒，稍微加快）
            easingFunction: Cesium.EasingFunction.LINEAR_NONE // 缓动函数（线性，匀速飞行）
        });
    }
}

// 高亮显示动物栖息地
function highlightAnimalHabitat(animalId) { // 高亮显示选中动物的栖息地，弱化其他动物栖息地
    // 重置所有栖息地颜色
    Object.keys(animalEntities).forEach(id => { // 遍历所有动物的实体
        const entities = animalEntities[id]; // 获取当前动物的所有实体
        entities.forEach(entity => { // 遍历当前动物的每个实体
            if (entity.habitatCircle) { // 若实体是栖息地圆形
                // 根据保护级别设置颜色
                const animal = animalsData.find(a => a.id === id); // 获取当前实体对应的动物数据
                let color; // 存储颜色（按保护级别）
                switch(animal.level) { // 根据濒危等级切换颜色
                    case 'CR':
                        color = Cesium.Color.RED; // 极危 - 红色
                        break;
                    case 'EN':
                        color = Cesium.Color.ORANGE; // 濒危 - 橙色
                        break;
                    case 'VU':
                        color = Cesium.Color.YELLOW; // 易危 - 黄色
                        break;
                    case 'NT':
                        color = Cesium.Color.GREEN; // 近危 - 绿色
                        break;
                    default:
                        color = Cesium.Color.GRAY; // 其他 - 灰色
                }
                
                // 更新栖息地透明度和边框宽度（选中动物高亮，其他弱化）
                entity.habitatCircle.ellipse.material = color.withAlpha(id === animalId ? 0.3 : 0.1); // 选中动物透明度0.3，其他0.1
                entity.habitatCircle.ellipse.outlineWidth = id === animalId ? 2 : 1; // 选中动物边框宽度2px，其他1px
                
                if (entity.animalMarker) { // 若存在动物图标标记
                    entity.animalMarker.billboard.scale = id === animalId ? 1.2 : 0.8; // 选中动物图标缩放1.2，其他0.8（突出选中）
                }
            }
        });
    });
}

// 筛选动物
function filterAnimals(level = 'all', habitat = 'all') { // 根据濒危等级和栖息地类型筛选动物（默认显示全部）
    // 筛选地图上的实体
    Object.keys(animalEntities).forEach(id => { // 遍历所有动物的实体
        const animal = animalsData.find(a => a.id === id); // 获取当前动物数据
        const entities = animalEntities[id]; // 获取当前动物的所有实体
        
        const levelMatch = level === 'all' || animal.level === level; // 判断是否符合等级筛选（all则全部符合）
        const habitatMatch = habitat === 'all' || animal.habitat === habitat; // 判断是否符合栖息地筛选（all则全部符合）
        const shouldShow = levelMatch && habitatMatch; // 同时符合等级和栖息地筛选才显示
        
        entities.forEach(entity => { // 遍历当前动物的每个实体，控制显示/隐藏
            if (entity.habitatCircle) entity.habitatCircle.show = shouldShow; // 栖息地圆形显示状态
            if (entity.animalMarker) entity.animalMarker.show = shouldShow; // 动物图标显示状态
            if (entity.migrationRoute) entity.migrationRoute.show = shouldShow; // 迁徙路线显示状态
            if (entity.startPoint) entity.startPoint.show = shouldShow; // 起点标记显示状态
            if (entity.endPoint) entity.endPoint.show = shouldShow; // 终点标记显示状态
        });
    });
    
    // 筛选动物列表
    document.querySelectorAll('.animal-item').forEach(item => { // 遍历所有动物列表项
        const itemLevel = item.dataset.level; // 获取列表项的濒危等级（data-level属性）
        const itemHabitat = item.dataset.habitat; // 获取列表项的栖息地类型（data-habitat属性）
        
        const levelMatch = level === 'all' || itemLevel === level; // 判断是否符合等级筛选
        const habitatMatch = habitat === 'all' || itemHabitat === habitat; // 判断是否符合栖息地筛选
        const shouldShow = levelMatch && habitatMatch; // 同时符合才显示
        
        item.style.display = shouldShow ? 'flex' : 'none'; // 符合条件则显示（flex布局），否则隐藏（none）
    });
}

// 切换视图模式
function switchView(view) { // 切换应用视图模式（概览/热点分析/迁徙路线/栖息地变化/关于）
    currentView = view; // 更新全局当前视图模式变量
    
    // 更新导航链接样式
    document.querySelectorAll('.nav-link').forEach(link => { // 遍历所有导航链接
        link.classList.remove('active'); // 移除所有导航链接的"选中"样式
        if (link.dataset.view === view) { // 若当前导航链接对应目标视图
            link.classList.add('active'); // 为该链接添加"选中"样式
        }
    });
    
    // 根据视图模式更新显示
    switch(view) { // 根据目标视图模式执行对应逻辑
        case 'overview': // 概览模式
            // 显示所有内容
            Object.keys(animalEntities).forEach(id => { // 遍历所有动物实体
                const entities = animalEntities[id]; // 获取当前动物的所有实体
                entities.forEach(entity => { // 所有实体设置为显示
                    if (entity.habitatCircle) entity.habitatCircle.show = true;
                    if (entity.animalMarker) entity.animalMarker.show = true;
                    if (entity.migrationRoute) entity.migrationRoute.show = true;
                    if (entity.startPoint) entity.startPoint.show = true;
                    if (entity.endPoint) entity.endPoint.show = true;
                });
            });
            
            // 重置视图
            viewer.camera.setView({ // 相机重置到中国全局视角
                destination: Cesium.Cartesian3.fromDegrees(104.0668, 30.6594, 4000000), // 目标位置（中国中部+4000公里高度）
                orientation: { // 相机朝向
                    heading: Cesium.Math.toRadians(0), // 水平朝向正北
                    pitch: Cesium.Math.toRadians(-60), // 俯视角-60度
                    roll: 0.0 // 翻滚角0
                },
                duration: 2 // 过渡动画持续2秒
            });
            break;
            
        case 'hotspot': // 热点分析模式
            // 显示所有栖息地，隐藏迁徙路线（注：原代码逻辑为显示所有，此处按代码注释）
            Object.keys(animalEntities).forEach(id => { // 遍历所有动物实体
                const entities = animalEntities[id]; // 获取当前动物的所有实体
                entities.forEach(entity => { // 所有实体设置为显示
                    if (entity.habitatCircle) entity.habitatCircle.show = true;
                    if (entity.animalMarker) entity.animalMarker.show = true;
                    if (entity.migrationRoute) entity.migrationRoute.show = true;
                    if (entity.startPoint) entity.startPoint.show = true;
                    if (entity.endPoint) entity.endPoint.show = true;
                });
            });
            
            // 显示分析面板
            document.getElementById('analysisPanel').classList.add('open'); // 打开分析面板
            break;
            
        case 'migration': // 迁徙路线模式
            // 显示所有内容
            Object.keys(animalEntities).forEach(id => { // 遍历所有动物实体
                const entities = animalEntities[id]; // 获取当前动物的所有实体
                entities.forEach(entity => { // 所有实体设置为显示
                    if (entity.habitatCircle) entity.habitatCircle.show = true;
                    if (entity.animalMarker) entity.animalMarker.show = true;
                    if (entity.migrationRoute) entity.migrationRoute.show = true;
                    if (entity.startPoint) entity.startPoint.show = true;
                    if (entity.endPoint) entity.endPoint.show = true;
                });
            });
            
            // 聚焦到有迁徙路线的动物
            const migrationAnimal = animalsData.find(animal => // 查找第一个有迁徙路线的动物
                animal.migrationRoutes && animal.migrationRoutes.length > 0
            );
            
            if (migrationAnimal) { // 若找到该动物
                focusOnAnimal(migrationAnimal); // 相机聚焦到该动物的栖息地
            }
            break;
            
        case 'habitat': // 栖息地变化模式
            // 显示所有栖息地，隐藏迁徙路线（注：原代码逻辑为显示所有，此处按代码注释）
            Object.keys(animalEntities).forEach(id => { // 遍历所有动物实体
                const entities = animalEntities[id]; // 获取当前动物的所有实体
                entities.forEach(entity => { // 所有实体设置为显示
                    if (entity.habitatCircle) entity.habitatCircle.show = true;
                    if (entity.animalMarker) entity.animalMarker.show = true;
                    if (entity.migrationRoute) entity.migrationRoute.show = true;
                    if (entity.startPoint) entity.startPoint.show = true;
                    if (entity.endPoint) entity.endPoint.show = true;
                });
            });
            
            // 显示时间轴
            document.getElementById('timelineContainer').style.display = 'block'; // 显示时间轴容器（控制栖息地年份变化）
            break;
            
        case 'about': // 关于模式
            // 显示所有内容
            Object.keys(animalEntities).forEach(id => { // 遍历所有动物实体
                const entities = animalEntities[id]; // 获取当前动物的所有实体
                entities.forEach(entity => { // 所有实体设置为显示
                    if (entity.habitatCircle) entity.habitatCircle.show = true;
                    if (entity.animalMarker) entity.animalMarker.show = true;
                    if (entity.migrationRoute) entity.migrationRoute.show = true;
                    if (entity.startPoint) entity.startPoint.show = true;
                    if (entity.endPoint) entity.endPoint.show = true;
                });
            });
            
            // 重置视图
            viewer.camera.setView({ // 相机重置到中国全局视角
                destination: Cesium.Cartesian3.fromDegrees(104.0668, 30.6594, 4000000), // 目标位置（中国中部+4000公里高度）
                orientation: { // 相机朝向
                    heading: Cesium.Math.toRadians(0), // 水平朝向正北
                    pitch: Cesium.Math.toRadians(-60), // 俯视角-60度
                    roll: 0.0 // 翻滚角0
                },
                duration: 2 // 过渡动画持续2秒
            });
            
            // 显示关于项目的信息
            alert('中国濒危动物多维度可视化项目\n\n本项目旨在通过热点分析和迁徙路线可视化，展示中国濒危动物的生存现状和保护成效，提高公众对濒危动物保护的认识和重视。\n\n数据来源：IUCN红色名录、国家林业和草原局、中国野生动物保护法\n\n技术支持：Cesium.js、Tailwind CSS、Chart.js'); // 弹出关于项目的提示框
            break;
    }
}

// 初始化事件监听
function initEventListeners() { // 初始化页面所有交互事件监听（导航、筛选、面板控制等）
    // 导航链接点击事件
    document.querySelectorAll('.nav-link').forEach(link => { // 遍历所有导航链接
        link.addEventListener('click', () => { // 绑定点击事件
            const view = link.dataset.view; // 获取链接对应的视图模式（data-view属性）
            switchView(view); // 调用视图切换函数
        });
    });
    
    // 侧边栏切换
    document.getElementById('sidebarToggle').addEventListener('click', () => { // 侧边栏切换按钮1点击事件
        const sidebar = document.getElementById('sidebar'); // 获取侧边栏DOM元素
        sidebar.classList.toggle('collapsed'); // 切换侧边栏"折叠"类名（控制显示/收缩）
        
        const icon = document.querySelector('#sidebarToggle i'); // 获取按钮图标元素
        if (sidebar.classList.contains('collapsed')) { // 若侧边栏折叠
            icon.className = 'fa fa-chevron-right'; // 图标切换为"▶"（展开提示）
        } else { // 若侧边栏展开
            icon.className = 'fa fa-chevron-left'; // 图标切换为"◀"（收缩提示）
        }
    });
    
    // 控制面板按钮
    document.getElementById('toggleSidebar').addEventListener('click', () => { // 侧边栏切换按钮2点击事件
        const sidebar = document.getElementById('sidebar'); // 获取侧边栏DOM元素
        sidebar.classList.toggle('collapsed'); // 切换侧边栏"折叠"类名
        const icon = document.querySelector('#sidebarToggle i'); // 获取按钮图标元素
        if (sidebar.classList.contains('collapsed')) { // 若折叠
            icon.className = 'fa fa-chevron-right'; // 图标切换为"▶"
        } else { // 若展开
            icon.className = 'fa fa-chevron-left'; // 图标切换为"◀"
        }
    });
    
    document.getElementById('toggleInfo').addEventListener('click', () => { // 信息面板切换按钮点击事件
        document.getElementById('infoPanel').classList.toggle('open'); // 切换信息面板"open"类名（显示/隐藏）
    });
    
    document.getElementById('toggleAnalysis').addEventListener('click', () => { // 分析面板切换按钮点击事件
        document.getElementById('analysisPanel').classList.toggle('open'); // 切换分析面板"open"类名（显示/隐藏）
    });
    
    document.getElementById('resetView').addEventListener('click', () => { // 视图重置按钮点击事件
        viewer.camera.setView({ // 相机重置到中国全局视角
            destination: Cesium.Cartesian3.fromDegrees(104.0668, 30.6594, 4000000), // 目标位置（中国中部+4000公里高度）
            orientation: { // 相机朝向
                heading: Cesium.Math.toRadians(0), // 水平朝向正北
                pitch: Cesium.Math.toRadians(-60), // 俯视角-60度
                roll: 0.0 // 翻滚角0
            },
            duration: 2 // 过渡动画持续2秒
        });
    });
    
    // 信息面板关闭按钮
    document.getElementById('infoClose').addEventListener('click', () => { // 信息面板关闭按钮点击事件
        document.getElementById('infoPanel').classList.remove('open'); // 移除信息面板"open"类名（隐藏）
    });
    
    // 分析面板关闭按钮
    document.getElementById('analysisClose').addEventListener('click', () => { // 分析面板关闭按钮点击事件
        document.getElementById('analysisPanel').classList.remove('open'); // 移除分析面板"open"类名（隐藏）
    });
    
    // 时间轴滑块
    const timelineSlider = document.getElementById('timelineSlider'); // 获取时间轴滑块DOM元素
    
    timelineSlider.addEventListener('input', () => { // 滑块拖动事件（实时更新）
        const year = parseInt(timelineSlider.value); // 获取滑块当前值（转换为整数年份）
        updateHabitatByYear(year); // 调用栖息地更新函数（根据年份调整栖息地大小）
    });
    
    // 筛选标签
    document.querySelectorAll('.filter-option').forEach(tag => { // 遍历所有筛选标签
        tag.addEventListener('click', () => { // 筛选标签点击事件
            // 找到同组的所有标签
            const parent = tag.parentElement; // 获取当前标签的父容器（筛选组）
            parent.querySelectorAll('.filter-option').forEach(t => { // 遍历同组所有标签
                t.classList.remove('active'); // 移除同组所有标签的"选中"样式
            });
            
            // 激活当前标签
            tag.classList.add('active'); // 为当前点击标签添加"选中"样式
            
            // 获取当前筛选值
            const levelFilter = document.querySelector('.filter-options:first-of-type .filter-option.active').dataset.filter; // 获取等级筛选的选中值
            const habitatFilter = document.querySelector('.filter-options:last-of-type .filter-option.active').dataset.habitat; // 获取栖息地筛选的选中值
            
            // 筛选动物
            filterAnimals(levelFilter, habitatFilter); // 调用筛选函数（根据选中值筛选）
        });
    });
    
    // 点击栖息地显示动物信息
    viewer.screenSpaceEventHandler.setInputAction((event) => { // Cesium画布左键点击事件
        const pickedObject = viewer.scene.pick(event.position); // 获取点击位置对应的Cesium实体
        
        if (Cesium.defined(pickedObject) && pickedObject.id) { // 若点击到有效实体
            const entity = pickedObject.id; // 获取点击的实体
            if (entity.properties && entity.properties.animalId) { // 若实体包含动物ID属性
                const animalId = entity.properties.animalId.getValue(); // 获取动物ID
                const animal = animalsData.find(a => a.id === animalId); // 根据ID查找对应的动物数据
                
                if (animal) { // 若找到动物
                    selectAnimal(animal); // 调用动物选中函数（显示该动物的详细信息）
                }
            }
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK); // 绑定左键点击事件类型
}

// 初始化分析图表
function initAnalysisChart() { // 初始化分析面板中的栖息地面积变化柱状图
    const ctx = document.getElementById('analysisChart').getContext('2d'); // 获取图表canvas的绘图上下文
    
    // 从animalsData数组中提取所有动物数据
    const labels = animalsData.map(animal => animal.name); // X轴标签（所有动物名称）
    
    // 为每种动物生成模拟的栖息地面积变化数据（50%-350%范围内的随机值）
    const data = animalsData.map(() => Math.floor(Math.random() * 300) + 50); // Y轴数据（随机生成50-350的整数）
    
    // 为每种动物生成对应的颜色
    const backgroundColor = animalsData.map(animal => { // 生成每个柱子的填充色（按动物濒危等级）
        // 根据保护级别设置不同的基础颜色
        let baseColor; // 存储基础颜色
        switch(animal.level) {
            case 'CR': baseColor = 'rgba(255, 0, 0, 0.5)'; break;      // 极危 - 红色半透明
            case 'EN': baseColor = 'rgba(255, 159, 64, 0.5)'; break;  // 濒危 - 橙色半透明
            case 'VU': baseColor = 'rgba(255, 255, 0, 0.5)'; break;   // 易危 - 黄色半透明
            case 'NT': baseColor = 'rgba(54, 162, 235, 0.5)'; break;  // 近危 - 蓝色半透明
            default: baseColor = 'rgba(75, 192, 192, 0.5)';           // 无危 - 绿色半透明
        }
        return baseColor;
    });
    
    const borderColor = backgroundColor.map(color => color.replace('0.5', '1')); // 生成每个柱子的边框色（填充色不透明版本）
    
    // 创建图表
    window.analysisChart = new Chart(ctx, { // 使用Chart.js创建柱状图，存储到全局变量
        type: 'bar', // 图表类型（柱状图）
        data: { // 图表数据
            labels: labels, // X轴标签（动物名称）
            datasets: [{ // 数据集（栖息地面积变化）
                label: '栖息地面积变化 (%)', // 数据集标签
                data: data, // Y轴数据（随机生成的面积变化百分比）
                backgroundColor: backgroundColor, // 柱子填充色（按濒危等级）
                borderColor: borderColor, // 柱子边框色（填充色不透明）
                borderWidth: 1 // 柱子边框宽度（1px）
            }]
        },
        options: { // 图表配置选项
            responsive: true, // 响应式（适配容器大小）
            maintainAspectRatio: false, // 不保持固定宽高比（容器控制大小）
            plugins: { // 插件配置
                legend: {
                    display: false // 隐藏图例（单数据集无需图例）
                },
                tooltip: { // 提示框配置
                    mode: 'index', // 提示模式（按索引显示同X轴数据）
                    intersect: false, // 不要求鼠标与柱子精确相交
                    backgroundColor: 'rgba(0, 0, 0, 0.8)', // 提示框背景色（黑色半透明）
                    titleColor: '#fff', // 提示框标题颜色（白色）
                    bodyColor: '#fff', // 提示框内容颜色（白色）
                    borderColor: 'rgba(255, 255, 255, 0.2)', // 提示框边框色（白色半透明）
                    borderWidth: 1 // 提示框边框宽度（1px）
                }
            },
            scales: { // 坐标轴配置
                x: { // X轴（动物名称）
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)' // 网格线颜色（白色极淡透明）
                    },
                    ticks: {
                        color: 'rgba(255, 255, 255, 0.7)' // 刻度文本颜色（白色70%透明度）
                    }
                },
                y: { // Y轴（面积变化百分比）
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)' // 网格线颜色（白色极淡透明）
                    },
                    ticks: {
                        color: 'rgba(255, 255, 255, 0.7)' // 刻度文本颜色（白色70%透明度）
                    }
                }
            }
        }
    });
}

// 初始化
function init() { // 应用初始化主函数（调用各初始化子函数）
    createAnimalEntities(); // 初始化动物Cesium可视化实体
    generateAnimalList(); // 生成侧边栏动物列表
    initEventListeners(); // 初始化所有交互事件监听
    initAnalysisChart(); // 初始化分析面板图表
    
    // 默认选择第一个动物
    if (animalsData.length > 0) { // 若存在动物数据
        selectAnimal(animalsData[0]); // 默认选中第一个动物
    }
    
    // 默认视图为概览
    switchView('overview'); // 初始化默认视图为"概览"模式
}