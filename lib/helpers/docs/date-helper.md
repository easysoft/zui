---
category: guide/helpers
---

# 日期辅助方法

## `createDate`

创建日期时间对象。

:::: info 定义：

```ts
function createDate(dateLike?: string | number | Date, forceNew?: boolean): Date;
```

**参数**：

* `dateLike`：日期对象、日期字符串或时间戳。省略时使用当前时间。
* `forceNew`：传入日期对象时，设为 `true` 会创建副本，默认返回原对象。

**返回值**：`Date`：日期时间对象。

::: tip 提示
形如 `2026-09-17` 的纯日期字符串会按**本地时区的零点**解析（`Date` 构造函数本身会把这种字符串当作 UTC 零点，在 UTC 以西的时区会得到前一天）。纯数字字符串会转为数字。数值小于 `10000000000` 时按秒计算，其余数值按毫秒计算。
:::

::::

## `addDate`

在一个日期时间对象上增加指定的时间。

::: info **定义：**

```ts
type DurationType = 'year' | 'month' | 'week' | 'day' | 'hour' | 'minute' | 'second';
function addDate(dateLike: string | number | Date, value: number | string, unit?: DurationType): Date;
```

**参数：**

* `dateLike`：日期时间对象或者日期时间字符串或者时间戳；
* `value`：增加的时间值，可使用负数向前推算，也可使用带单位的字符串，如 `'2week'`；
* `unit`：`value` 为数字时使用的时间单位，默认为 `day`。

**返回值：** `Date`：日期时间对象。

:::

## `formatDate`

格式化日期时间对象。

::: info **定义：**

```ts
function formatDate(dateLike: string | number | Date, format?: string | ((date: Date) => string), invalidDateValue?: string): string;
```

**参数：**

* `dateLike`：日期时间对象或者日期时间字符串或者时间戳；
* `format`：默认模板为 `yyyy-MM-dd hh:mm`，也可传入接收日期并返回字符串的函数；
* `invalidDateValue`：无效日期的返回值，默认为空字符串。

**返回值：** `string`：格式化后的日期时间字符串。

:::

常用占位符如下。示例取本地时间 `2026-09-17T13:05:09.007`。

| 组成 | 占位符 | 对应结果 |
| --- | --- | --- |
| 年 | `yyyy`、`yy` | `2026`、`26` |
| 月、日 | `MM`、`M`；`dd`、`d` | `09`、`9`；`17`、`17` |
| 小时（0–23） | `hh`、`h` | `13`、`13` |
| 分、秒 | `mm`、`m`；`ss`、`s` | `05`、`5`；`09`、`9` |
| 毫秒 | `SSS`、`S` | `007`、`7` |

## 日期比较

一组用于比较两个日期时间的方法，第二个参数留空时默认使用当前系统时间。

::: info 定义：

```ts
function isSameDay(date1: DateLike, date2?: DateLike): boolean;
function isSameMonth(date1: DateLike, date2?: DateLike): boolean;
function isSameYear(date1: DateLike, date2?: DateLike): boolean;
function isSameWeek(date1: DateLike, date2?: DateLike): boolean;
```

**说明**：

* `isSameWeek` 以本地日历为准，且以**周一**作为一周的第一天。因此同一周的周一与周日返回 `true`，下一周的周一返回 `false`。

:::

**示例**

```js
zui.isSameDay('2026-08-01 08:00', '2026-08-01 20:00'); // true
zui.isSameWeek('2026-06-01', '2026-06-07');            // true（周一与同周周日）
zui.isSameWeek('2026-06-01', '2026-06-08');            // false（下一周周一）
```

## 相对日期判断

判断某个日期是否为今天、昨天或明天。这些方法基于**本地日历日期**计算，在夏令时切换等日长不为 24 小时的日期附近也能得到正确结果。

::: info 定义：

```ts
function isToday(date: DateLike, now?: DateLike): boolean;
function isYesterday(date: DateLike, now?: DateLike): boolean;
function isTomorrow(date: DateLike, now?: DateLike): boolean;
```

**参数**：

* `date`：要判断的日期时间表达值；
* `now`：作为“今天”判断依据的日期，留空时使用当前系统时间。

:::

**示例**

```js
zui.isYesterday('2026-07-31', '2026-08-01'); // true
zui.isTomorrow('2026-08-02', '2026-08-01');  // true
```

## `formatDateSpan`

格式化一个日期时间范围，自动省略两端相同的年、月部分。

::: info 定义：

```ts
function formatDateSpan(
    date1: DateLike,
    date2: DateLike,
    format?: {full?: string; month?: string; day?: string; str?: string},
): string;
```

:::
