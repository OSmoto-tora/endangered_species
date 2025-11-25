// 获取页面中类名为"background"的元素，用于后续设置视差效果
const background = document.querySelector(".background")

// 为整个文档添加滚动事件监听器，当页面滚动时触发回调函数
document.addEventListener('scroll', () => {
    // 获取垂直方向滚动的距离（像素值）
    const scrollY = window.scrollY
    // 根据滚动距离调整背景图片的位置，实现视差效果
    // 水平和垂直方向都在50%基础上加上滚动距离，使背景滚动速度与页面不同步
    background.style.backgroundPosition = `calc(50% + ${scrollY}px) calc(50% + ${scrollY}px)`
})

// 时间轴滚动效果（使用立即执行函数表达式，避免全局变量污染，同时传入jQuery作为参数）
(function ($) {
    // 定义一个jQuery插件，命名为timeline
    $.fn.timeline = function () {
        // 定义选择器对象，存储相关DOM元素和类名
        var selectors = {
            id: $(this), // 当前调用插件的元素（即$("#shell")）
            item: $(this).find(".item"), // 查找当前元素下所有类名为"item"的子元素
            activeClass: "item--active", // 定义活跃状态的类名（未在后续使用，预留扩展）
            img: ".img" // 图片元素的选择器
        };

        // 设置时间轴容器的背景图片为第一个item中的图片
        selectors.id.css(
            "background-image",
            "url(" +
            // 找到第一个item下的图片元素，获取其src属性值
            selectors.item.first()
                .find(selectors.img)
                .attr("src") +
            ")"
        );

        // 为窗口添加滚动事件监听器，当页面滚动时触发
        $(window).scroll(function () {
            var max, min; // 用于存储每个item的位置范围
            // 获取当前页面滚动的距离（从顶部开始计算）
            var pos = $(this).scrollTop();

            // 遍历所有时间轴项目
            selectors.item.each(function (i) {
                // 获取当前item距离页面顶部的偏移量（最小位置）
                min = $(this).offset().top;
                // 计算当前item的最大位置（偏移量 + 自身高度）
                max = $(this).height() + $(this).offset().top;
                var that = $(this); // 保存当前item的引用

                // 当滚动位置在当前item的可见范围内（留出10px的缓冲）
                if (pos <= max - 10 && pos >= min) {
                    // 更新时间轴容器的背景图片为当前item中的图片
                    selectors.id.css(
                        "background-image",
                        "url(" +
                        $(this)
                            .find(selectors.img)
                            .attr("src") +
                        ")"
                    );
                }
            });
        });
    };
})(jQuery)

// 为id为"shell"的元素应用timeline插件，初始化时间轴效果
$("#shell").timeline();