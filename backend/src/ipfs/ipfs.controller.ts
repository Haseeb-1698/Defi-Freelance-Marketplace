import { Controller, Post, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags, ApiBearerAuth, ApiConsumes } from "@nestjs/swagger";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { IpfsService } from "./ipfs.service";

@ApiTags("ipfs")
@Controller("ipfs")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class IpfsController {
  constructor(private readonly ipfsService: IpfsService) {}

  @Post("upload")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file"))
  async upload(@UploadedFile() file: any) {
    const cid = await this.ipfsService.uploadBuffer(file.originalname, file.buffer, file.mimetype);
    return { cid, url: this.ipfsService.gatewayUrl(cid) };
  }
}
