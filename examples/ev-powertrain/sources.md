# 工况、建模和事实来源

## 驱动请求与实车控制

正值表示驱动，负值表示回收请求。加速踏板本身只会回到零。片中用一条信号安排工况，车辆控制器还会根据转速、电流和各项限制分配扭矩。

## 同步与扭矩

同步转速 n = 60 f / p，p 是极对数。三相电流相差 120° 电角度。转矩与电流大小及方向有关，内置式电机还有磁阻转矩。同步指稳定运行时转子转速与磁场机械转速相同。

## 车速与传动

本例按每 84 转/分对应 1 km/h 换算。轴端用 14 齿与 28 齿演示一对齿轮的转向和降速，实际总减速比还取决于其他齿轮级与轮胎尺寸。

## 电量增加了多少

示意曲线积分得到约 404 kJ，即 0.112 kWh。按约 28 kWh 的可用容量换算，电量从 78.0% 增至 78.4%。−45 kW 是短时峰值，末段回充功率逐渐降至零。

## 动画的简化条件

- 本项目展示 400 V 级电池、两对极内置永磁同步电机与 SiC 三相桥的一种组合。三电系统也有其他器件和电机选型。
- 车速按照踏板分段函数的积分设定。转矩、车速与功率是配合讲解的示例，未建立包含车重、风阻、轮胎和机械损耗的完整动力学模型。
- 三色光带相差 120°，用空间疏密表示基波频率变化。待机阶段先展示参考相位。芯片引脚上的电弧为视觉强调，正常工作时引脚间不会放电。粒子跟随能量传递方向，不能用来判断电子运动方向。
- 转子和磁场按机械角积分，慢放约 190 倍。极间弧线和转矩角只提示相对方向，不代表有限元磁通计算。齿轮按节圆、齿数比和相位动画，齿廓为图解近似。
- 电池回充负号遵循放电为正的习惯。绿色粒子表示功率传递方向。闭环对照的是两个不同时刻的工况。电池充电能力和控制策略会限制可回收功率。
- 本次 3D 版保留上一版口播和字幕。激光剖切、冲击波和发光材质均为讲解效果，车辆外形及布局为原创示意，不对应特定量产车型。

## 资料索引

1. [美国能源部 AFDC · 纯电动车的组成与传动路径](https://afdc.energy.gov/vehicles/how-do-all-electric-cars-work)
2. [德州仪器 · 牵引逆变器与功率器件选型](https://www.ti.com/solution/traction-inverter/)
3. [Imperix · 三组半桥与电感负载](https://imperix.com/doc/help/how-to-build-a-3-phase-inverter?currentThread=power-electronic-bundle)
4. [MathWorks · 永磁同步电机的电角度、极对数和转矩方程](https://www.mathworks.com/help/simscape-electrical/ref/pmsm.html)
5. [Ansys Motor-CAD · 内置式 V 形永磁体结构示例](https://ansyshelp.ansys.com/public/Views/Secured/MotorCAD/v261/en/Motor-CAD_UG/MotorCAD/topics/rotortype.html)
6. [美国能源部 FEMP · 制动回收的能量来源和模式选择](https://www.energy.gov/cmei/femp/articles/electric-vehicle-technology-overview-federal-fleet-training)
7. [德州仪器 SDAA370 · 踏板请求、磁场定向控制与双向能量传递](https://www.ti.com/lit/an/sdaa370/sdaa370.pdf)
