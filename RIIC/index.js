const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');

// 读取用户数据
const getUsers = () => {
  const data = fs.readFileSync(path.join(__dirname, 'users.json'), 'utf8');
  return JSON.parse(data);
};
function findUser(username) {
  const users = getUsers();
  const target = users.find(u => u.username === username);
  return target;
}
// 写入用户数据
const saveUsers = (users) => {
  fs.writeFileSync(path.join(__dirname, 'users.json'), JSON.stringify(users, null, 2), 'utf8');
};
// 密码正则
const validatePWD = (password) => {
  const regex = /^(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
  return regex.test(password);
}
// 创建服务器
const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

   res.setHeader('Access-Control-Allow-Origin', '*');
   res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

   if (method === 'OPTIONS') {
     res.writeHead(204);
     res.end();
     return;
   }

  res.setHeader('Content-Type', 'application/json');

  // 处理 POST /login 请求
  if (method === 'POST') {
      let isNew = false;
      let isBan = false;
      let inMaintain = false;
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      req.on('end', () => {
        const { username, password } = JSON.parse(body);
        const users = getUsers();
        const target = findUser(username);
        let responseMessage = {};
        if (username) {
          if (target) {
            if (!password) {
              responseMessage = { message: '用户存在，密码未填写', isNew, isBan, inMaintain };
              res.writeHead(400);
            } else if (username && target.password === password) {
              responseMessage = { message: '用户存在，密码正确', isNew, isBan, inMaintain };
              res.writeHead(200);
            } else {
              responseMessage = { message: '用户存在，密码错误', isNew, isBan, inMaintain };
              res.writeHead(401);
            }
          } else {
            isNew = true;
            if (!password) {
              responseMessage = { message: '新用户，请提供有效密码', isNew, isBan, inMaintain };
              res.writeHead(400);
            } else {
              const validity = validatePWD(password);
              if (validity) {
                users.push({ username, password });
                //saveUsers(users);
                responseMessage = { message: '新用户，注册成功', isNew, isBan, inMaintain };
                res.writeHead(201);
              } else {
                responseMessage = { message: '新用户，密码格式错误', isNew, isBan, inMaintain };
                res.writeHead(412);
              }
            }
          }
        } else {
          responseMessage = { message: '用户名未填写', isNew, isBan, inMaintain };
          res.writeHead(422);
        }
        res.end(JSON.stringify(responseMessage));
      });
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ message: '未找到资源', isNew: false, isBan: false, inMaintain: false }));
    }
  });

const port = 3000;
server.listen(port, () => {
  console.log(`服务器正在 http://localhost:${port} 上运行`);
});