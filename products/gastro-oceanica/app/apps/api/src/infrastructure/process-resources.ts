import {parseProcIo, globalRuntimeResourceScope} from '../domain/observability';
import {type RuntimeIoSample, type RuntimeResourceSample, type ResourceScope} from '../ports/observability';
import {readFileSync} from 'node:fs';

function captureRuntimeIo():RuntimeIoSample|null{
  if(process.platform!=='linux')return null;
  try{return parseProcIo(readFileSync('/proc/self/io','utf8'));}catch{return null;}
}

export function captureRuntimeResources(scope:ResourceScope):RuntimeResourceSample|null{
  if(!globalRuntimeResourceScope(scope))return null;
  const memory=process.memoryUsage(),cpu=process.cpuUsage(),io=captureRuntimeIo();
  return {source:'node-api-process',observedAt:new Date().toISOString(),rssBytes:memory.rss,heapUsedBytes:memory.heapUsed,heapTotalBytes:memory.heapTotal,externalBytes:memory.external,cpuUserMicros:cpu.user,cpuSystemMicros:cpu.system,uptimeSeconds:Math.floor(process.uptime()),...(io?{io}:{})};
}
